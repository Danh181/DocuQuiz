using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class AuthService : IAuthService
{
    private const int OtpExpiryMinutes = 5;
    private const int OtpResendCooldownSeconds = 60;
    private const int MaxOtpFailedAttempts = 5;

    private readonly IUserRepository _userRepository;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly IEmailOtpRepository _emailOtpRepository;
    private readonly INotificationRepository _notificationRepository;
    private readonly IEmailService _emailService;
    private readonly IGoogleTokenValidator _googleTokenValidator;
    private readonly IUnitOfWork _unitOfWork;
    private readonly JwtOptions _jwtOptions;

    public AuthService(
        IUserRepository userRepository,
        IRefreshTokenRepository refreshTokenRepository,
        IEmailOtpRepository emailOtpRepository,
        INotificationRepository notificationRepository,
        IEmailService emailService,
        IGoogleTokenValidator googleTokenValidator,
        IUnitOfWork unitOfWork,
        IOptions<JwtOptions> jwtOptions)
    {
        _userRepository = userRepository;
        _refreshTokenRepository = refreshTokenRepository;
        _emailOtpRepository = emailOtpRepository;
        _notificationRepository = notificationRepository;
        _emailService = emailService;
        _googleTokenValidator = googleTokenValidator;
        _unitOfWork = unitOfWork;
        _jwtOptions = jwtOptions.Value;
    }

    public async Task SendRegisterOtpAsync(SendOtpRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        if (await _userRepository.ExistsByEmailAsync(normalizedEmail, cancellationToken))
        {
            throw new ConflictException("Email này đã được đăng ký.");
        }

        await EnforceOtpCooldownAsync(normalizedEmail, EmailOtpPurpose.Register, cancellationToken);
        await IssueAndSendOtpAsync(normalizedEmail, EmailOtpPurpose.Register, cancellationToken);
    }

    public async Task<UserProfileResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var displayName = request.DisplayName.Trim();

        if (string.IsNullOrWhiteSpace(displayName))
        {
            throw new BadRequestException("Tên hiển thị không được để trống.");
        }

        if (await _userRepository.ExistsByEmailAsync(normalizedEmail, cancellationToken))
        {
            throw new ConflictException("Email này đã được đăng ký.");
        }

        var otp = await VerifyOtpOrThrowAsync(normalizedEmail, EmailOtpPurpose.Register, request.OtpCode, cancellationToken);

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 11),
            DisplayName = displayName,
            Role = UserRole.User,
            Status = UserStatus.Active,
            DailyFreeUsed = 0,
            LastFreeResetDate = QuotaHelper.GetTodayVietnamDate(),
            PaidCredits = 0,
            CreatedAt = DateTime.UtcNow
        };

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            otp.ConsumedAtUtc = DateTime.UtcNow;
            _emailOtpRepository.Update(otp);
            await _userRepository.AddAsync(user, ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);

        return EntityMapper.ToProfileResponse(user);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || user.Status == UserStatus.Deleted)
        {
            throw new UnauthorizedException("Email hoặc mật khẩu không chính xác.");
        }

        if (user.Status == UserStatus.Locked)
        {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        if (string.IsNullOrWhiteSpace(user.PasswordHash))
        {
            throw new UnauthorizedException(
                "Tài khoản này đăng nhập bằng Google và chưa có mật khẩu. Vui lòng đăng nhập bằng Google hoặc dùng tính năng Quên mật khẩu để tạo mật khẩu.");
        }

        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedException("Email hoặc mật khẩu không chính xác.");
        }

        if (QuotaHelper.RefreshIfNeeded(user))
        {
            _userRepository.Update(user);
            await _notificationRepository.AddAsync(NotificationFactory.DailyQuotaReset(user.Id), cancellationToken);
        }

        var accessToken = GenerateAccessToken(user);
        var (rawRefreshToken, refreshTokenEntity) = CreateRefreshTokenEntity(user.Id);

        await _refreshTokenRepository.AddAsync(refreshTokenEntity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new AuthResponse(accessToken, rawRefreshToken);
    }

    public async Task<AuthResponse> GoogleLoginAsync(GoogleLoginRequest request, CancellationToken cancellationToken = default)
    {
        var payload = await _googleTokenValidator.ValidateIdTokenAsync(request.IdToken, cancellationToken);
        if (!payload.EmailVerified)
        {
            throw new UnauthorizedException("Email của tài khoản Google chưa được xác thực.");
        }

        var normalizedEmail = payload.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByGoogleIdAsync(payload.GoogleId, cancellationToken)
            ?? await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        var isNewUser = user is null;
        if (user is null)
        {
            var displayName = ResolveGoogleDisplayName(payload.Name, normalizedEmail);
            user = new User
            {
                Id = Guid.NewGuid(),
                Email = normalizedEmail,
                GoogleId = payload.GoogleId,
                PasswordHash = null,
                DisplayName = displayName,
                Role = UserRole.User,
                Status = UserStatus.Active,
                DailyFreeUsed = 0,
                LastFreeResetDate = QuotaHelper.GetTodayVietnamDate(),
                PaidCredits = 0,
                CreatedAt = DateTime.UtcNow
            };
        }
        else
        {
            if (user.Status == UserStatus.Locked)
            {
                throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
            }

            if (user.Status == UserStatus.Deleted)
            {
                throw new UnauthorizedException("Tài khoản không tồn tại hoặc đã bị xóa.");
            }

            var updated = false;
            if (string.IsNullOrWhiteSpace(user.GoogleId))
            {
                user.GoogleId = payload.GoogleId;
                updated = true;
            }

            if (QuotaHelper.RefreshIfNeeded(user))
            {
                updated = true;
                await _notificationRepository.AddAsync(NotificationFactory.DailyQuotaReset(user.Id), cancellationToken);
            }

            if (updated)
            {
                _userRepository.Update(user);
            }
        }

        var accessToken = GenerateAccessToken(user);
        var (rawRefreshToken, refreshTokenEntity) = CreateRefreshTokenEntity(user.Id);

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            if (isNewUser)
            {
                await _userRepository.AddAsync(user, ct);
            }

            await _refreshTokenRepository.AddAsync(refreshTokenEntity, ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);

        return new AuthResponse(accessToken, rawRefreshToken);
    }

    public async Task SendForgotPasswordOtpAsync(SendOtpRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || user.Status == UserStatus.Deleted)
        {
            throw new NotFoundException("Không tìm thấy tài khoản với email này.");
        }

        if (user.Status == UserStatus.Locked)
        {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        await EnforceOtpCooldownAsync(normalizedEmail, EmailOtpPurpose.ResetPassword, cancellationToken);
        await IssueAndSendOtpAsync(normalizedEmail, EmailOtpPurpose.ResetPassword, cancellationToken);
    }

    public async Task VerifyForgotPasswordOtpAsync(VerifyOtpRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || user.Status == UserStatus.Deleted)
        {
            throw new NotFoundException("Không tìm thấy tài khoản với email này.");
        }

        if (user.Status == UserStatus.Locked)
        {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        await VerifyOtpOrThrowAsync(normalizedEmail, EmailOtpPurpose.ResetPassword, request.OtpCode, cancellationToken);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || user.Status == UserStatus.Deleted)
        {
            throw new NotFoundException("Không tìm thấy tài khoản với email này.");
        }

        if (user.Status == UserStatus.Locked)
        {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        var otp = await VerifyOtpOrThrowAsync(normalizedEmail, EmailOtpPurpose.ResetPassword, request.OtpCode, cancellationToken);
        var activeRefreshTokens = await _refreshTokenRepository.GetActiveTokensByUserIdAsync(user.Id, cancellationToken);

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var nowUtc = DateTime.UtcNow;
            otp.ConsumedAtUtc = nowUtc;
            _emailOtpRepository.Update(otp);

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, workFactor: 11);
            _userRepository.Update(user);

            foreach (var token in activeRefreshTokens)
            {
                token.RevokedAtUtc = nowUtc;
                _refreshTokenRepository.Update(token);
            }

            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }

    public async Task<AuthResponse> RefreshTokenAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        var rawToken = request.RefreshToken.Trim();
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            throw new UnauthorizedException("Refresh token không hợp lệ.");
        }

        var tokenHash = HashToken(rawToken);
        var storedToken = await _refreshTokenRepository.GetByTokenHashWithUserAsync(tokenHash, cancellationToken);

        if (storedToken is null || storedToken.RevokedAtUtc.HasValue || storedToken.ExpiresAtUtc <= DateTime.UtcNow)
        {
            throw new UnauthorizedException("Refresh token không hợp lệ hoặc đã hết hạn.");
        }

        if (storedToken.User.Status != UserStatus.Active)
        {
            throw new ForbiddenException("Tài khoản đã bị khóa hoặc xóa, không thể làm mới token.");
        }

        var user = storedToken.User;
        var newAccessToken = GenerateAccessToken(user);
        var (newRawRefreshToken, newRefreshTokenEntity) = CreateRefreshTokenEntity(user.Id);

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            storedToken.RevokedAtUtc = DateTime.UtcNow;
            _refreshTokenRepository.Update(storedToken);
            await _refreshTokenRepository.AddAsync(newRefreshTokenEntity, ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);

        return new AuthResponse(newAccessToken, newRawRefreshToken);
    }

    public async Task LogoutAsync(Guid userId, RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        var rawToken = request.RefreshToken.Trim();
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return;
        }

        var tokenHash = HashToken(rawToken);
        var storedToken = await _refreshTokenRepository.GetByTokenHashWithUserAsync(tokenHash, cancellationToken);
        if (storedToken is null)
        {
            return;
        }

        if (storedToken.UserId != userId)
        {
            throw new ForbiddenException("Bạn không có quyền thu hồi refresh token này.");
        }

        if (!storedToken.RevokedAtUtc.HasValue)
        {
            storedToken.RevokedAtUtc = DateTime.UtcNow;
            _refreshTokenRepository.Update(storedToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<TokenIdentityResult?> ResolveTokenIdentityAsync(string email, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return null;
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);
        return user is null || user.Status != UserStatus.Active
            ? null
            : new TokenIdentityResult(user.Id, user.Role);
    }

    public async Task<UserProfileResponse> GetMeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        if (QuotaHelper.RefreshIfNeeded(user))
        {
            _userRepository.Update(user);
            await _notificationRepository.AddAsync(NotificationFactory.DailyQuotaReset(user.Id), cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return EntityMapper.ToProfileResponse(user);
    }

    public async Task<UserProfileResponse> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken cancellationToken = default)
    {
        var displayName = request.DisplayName.Trim();
        if (string.IsNullOrWhiteSpace(displayName))
        {
            throw new BadRequestException("Tên hiển thị không được để trống.");
        }

        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        user.DisplayName = displayName;
        _userRepository.Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return EntityMapper.ToProfileResponse(user);
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        if (string.IsNullOrWhiteSpace(user.PasswordHash))
        {
            throw new BadRequestException("Tài khoản Google chưa có mật khẩu. Vui lòng dùng tính năng Quên mật khẩu để tạo mật khẩu mới.");
        }

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, workFactor: 11);
        _userRepository.Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task EnforceOtpCooldownAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        CancellationToken cancellationToken)
    {
        var latest = await _emailOtpRepository.GetLatestCreatedAsync(normalizedEmail, purpose, cancellationToken);
        if (latest is null)
        {
            return;
        }

        var elapsedSeconds = (DateTime.UtcNow - latest.CreatedAt).TotalSeconds;
        if (elapsedSeconds < OtpResendCooldownSeconds)
        {
            var waitSeconds = Math.Max(1, (int)Math.Ceiling(OtpResendCooldownSeconds - elapsedSeconds));
            throw new TooManyRequestsException($"Vui lòng chờ {waitSeconds} giây trước khi yêu cầu gửi lại mã OTP.");
        }
    }

    private async Task IssueAndSendOtpAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        CancellationToken cancellationToken)
    {
        var rawOtpCode = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");

        // Send email first so SMTP failures do not lock the user behind cooldown or invalidate working codes
        await _emailService.SendOtpEmailAsync(normalizedEmail, rawOtpCode, purpose, OtpExpiryMinutes, cancellationToken);

        var nowUtc = DateTime.UtcNow;
        var previousActive = await _emailOtpRepository.GetAllActiveAsync(normalizedEmail, purpose, cancellationToken);
        var newOtp = new EmailOtp
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            Purpose = purpose,
            CodeHash = HashOtp(normalizedEmail, purpose, rawOtpCode),
            FailedAttempts = 0,
            ExpiresAtUtc = nowUtc.AddMinutes(OtpExpiryMinutes),
            CreatedAt = nowUtc
        };

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var oldOtp in previousActive)
            {
                oldOtp.ConsumedAtUtc = nowUtc;
                _emailOtpRepository.Update(oldOtp);
            }

            await _emailOtpRepository.AddAsync(newOtp, ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }

    private async Task<EmailOtp> VerifyOtpOrThrowAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        string rawOtpCode,
        CancellationToken cancellationToken)
    {
        var otp = await _emailOtpRepository.GetLatestActiveAsync(normalizedEmail, purpose, cancellationToken);
        var nowUtc = DateTime.UtcNow;

        if (otp is null)
        {
            throw new BadRequestException("Mã OTP không tồn tại hoặc đã được sử dụng. Vui lòng yêu cầu mã mới.");
        }

        if (otp.ExpiresAtUtc <= nowUtc)
        {
            otp.ConsumedAtUtc = nowUtc;
            _emailOtpRepository.Update(otp);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new BadRequestException("Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        }

        if (otp.FailedAttempts >= MaxOtpFailedAttempts)
        {
            otp.ConsumedAtUtc = nowUtc;
            _emailOtpRepository.Update(otp);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new BadRequestException("Bạn đã nhập sai mã OTP quá số lần cho phép. Vui lòng yêu cầu mã mới.");
        }

        var expectedHash = Encoding.UTF8.GetBytes(otp.CodeHash);
        var providedHash = Encoding.UTF8.GetBytes(HashOtp(normalizedEmail, purpose, rawOtpCode.Trim()));
        var isMatch = expectedHash.Length == providedHash.Length &&
                      CryptographicOperations.FixedTimeEquals(expectedHash, providedHash);

        if (!isMatch)
        {
            otp.FailedAttempts += 1;
            var remaining = MaxOtpFailedAttempts - otp.FailedAttempts;
            if (remaining <= 0)
            {
                otp.ConsumedAtUtc = nowUtc;
            }

            _emailOtpRepository.Update(otp);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            throw new BadRequestException(remaining > 0
                ? $"Mã OTP không chính xác. Bạn còn {remaining} lần thử."
                : "Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã mới.");
        }

        return otp;
    }

    private static string ResolveGoogleDisplayName(string? googleName, string normalizedEmail)
    {
        var candidate = string.IsNullOrWhiteSpace(googleName)
            ? normalizedEmail.Split('@')[0]
            : googleName.Trim();

        if (candidate.Length < 2)
        {
            candidate = "Người dùng Google";
        }

        return candidate.Length > 150 ? candidate[..150] : candidate;
    }

    private string GenerateAccessToken(User user)
    {
        if (string.IsNullOrWhiteSpace(_jwtOptions.SecretKey) || _jwtOptions.SecretKey.Length < 32)
        {
            throw new InvalidOperationException("Jwt:SecretKey phải được cấu hình với ít nhất 32 ký tự.");
        }

        var expiryMinutes = _jwtOptions.ExpiryMinutes > 0 ? _jwtOptions.ExpiryMinutes : 1440;
        var expiresAtUtc = DateTime.UtcNow.AddMinutes(expiryMinutes);

        var claims = new List<Claim>
        {
            new("Email", user.Email),
            new("Name", user.DisplayName)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtOptions.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _jwtOptions.Issuer,
            audience: _jwtOptions.Audience,
            claims: claims,
            expires: expiresAtUtc,
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private (string RawToken, RefreshToken Entity) CreateRefreshTokenEntity(Guid userId)
    {
        var bytes = RandomNumberGenerator.GetBytes(64);
        var rawToken = Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');

        var expiryDays = _jwtOptions.RefreshTokenExpiryDays > 0 ? _jwtOptions.RefreshTokenExpiryDays : 7;
        var entity = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            TokenHash = HashToken(rawToken),
            ExpiresAtUtc = DateTime.UtcNow.AddDays(expiryDays),
            CreatedAt = DateTime.UtcNow
        };

        return (rawToken, entity);
    }

    private static string HashToken(string rawToken)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken))).ToLowerInvariant();

    private static string HashOtp(string normalizedEmail, EmailOtpPurpose purpose, string rawOtpCode)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{normalizedEmail}|{purpose}|{rawOtpCode}"))).ToLowerInvariant();
}
