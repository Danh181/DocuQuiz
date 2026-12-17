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
    private readonly IUserRepository _userRepository;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly JwtOptions _jwtOptions;

    public AuthService(
        IUserRepository userRepository,
        IRefreshTokenRepository refreshTokenRepository,
        IUnitOfWork unitOfWork,
        IOptions<JwtOptions> jwtOptions)
    {
        _userRepository = userRepository;
        _refreshTokenRepository = refreshTokenRepository;
        _unitOfWork = unitOfWork;
        _jwtOptions = jwtOptions.Value;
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

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 11),
            DisplayName = displayName,
            Role = UserRole.User,
            DailyFreeUsed = 0,
            LastFreeResetDate = QuotaHelper.GetTodayVietnamDate(),
            PaidCredits = 0,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.AddAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return EntityMapper.ToProfileResponse(user);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedException("Email hoặc mật khẩu không chính xác.");
        }

        if (user.Status == UserStatus.Locked)
        {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        if (user.Status == UserStatus.Deleted)
        {
            throw new UnauthorizedException("Tài khoản không tồn tại hoặc đã bị xóa.");
        }

        var accessToken = GenerateAccessToken(user);
        var (rawRefreshToken, refreshTokenEntity) = CreateRefreshTokenEntity(user.Id);

        await _refreshTokenRepository.AddAsync(refreshTokenEntity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new AuthResponse(accessToken, rawRefreshToken);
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

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, workFactor: 11);
        _userRepository.Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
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
}
