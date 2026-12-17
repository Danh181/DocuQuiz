using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Users;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UserService(
        IUserRepository userRepository,
        IRefreshTokenRepository refreshTokenRepository,
        IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _refreshTokenRepository = refreshTokenRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PagedResult<AdminUserSummaryResponse>> GetUsersAsync(
        AdminUserQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _userRepository.GetPagedForAdminAsync(
            query.Search,
            query.Role,
            query.Status,
            query.Page,
            query.PageSize,
            cancellationToken);

        var mapped = items.Select(p => new AdminUserSummaryResponse(
            p.User.Id,
            p.User.Email,
            p.User.DisplayName,
            p.User.Role,
            p.User.Status,
            p.User.PaidCredits,
            p.DeckCount,
            p.PaidOrderCount,
            p.User.CreatedAt)).ToList();

        return PagedResult<AdminUserSummaryResponse>.Create(mapped, query.Page, query.PageSize, totalCount);
    }

    public async Task<AdminUserDetailResponse> GetUserByIdAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var projection = await _userRepository.GetAdminDetailByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        return new AdminUserDetailResponse(
            projection.User.Id,
            projection.User.Email,
            projection.User.DisplayName,
            projection.User.Role,
            projection.User.Status,
            EntityMapper.ToQuotaResponse(projection.User),
            projection.DeckCount,
            projection.PaidOrderCount,
            projection.User.CreatedAt);
    }

    public async Task CreateUserAsync(AdminCreateUserRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var displayName = request.DisplayName.Trim();

        if (string.IsNullOrWhiteSpace(displayName))
        {
            throw new BadRequestException("Tên hiển thị không được để trống.");
        }

        if (await _userRepository.ExistsByEmailAsync(normalizedEmail, cancellationToken))
        {
            throw new ConflictException("Email này đã tồn tại trong hệ thống.");
        }

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 11),
            DisplayName = displayName,
            Role = request.Role,
            Status = UserStatus.Active,
            DailyFreeUsed = 0,
            LastFreeResetDate = QuotaHelper.GetTodayVietnamDate(),
            PaidCredits = 0,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.AddAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateUserAsync(
        Guid currentAdminId,
        Guid targetUserId,
        AdminUpdateUserRequest request,
        CancellationToken cancellationToken = default)
    {
        var displayName = request.DisplayName.Trim();
        if (string.IsNullOrWhiteSpace(displayName))
        {
            throw new BadRequestException("Tên hiển thị không được để trống.");
        }

        if (currentAdminId == targetUserId && request.Role != UserRole.Admin)
        {
            throw new BadRequestException("Không được tự thu hồi quyền Admin của tài khoản đang sử dụng.");
        }

        var user = await _userRepository.GetByIdAsync(targetUserId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        if (user.Status == UserStatus.Deleted)
        {
            throw new BadRequestException("Không thể chỉnh sửa tài khoản đã bị xóa mềm. Vui lòng khôi phục trạng thái trước.");
        }

        user.DisplayName = displayName;
        user.Role = request.Role;

        _userRepository.Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateUserStatusAsync(
        Guid currentAdminId,
        Guid targetUserId,
        AdminUpdateUserStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        if (currentAdminId == targetUserId && request.Status != UserStatus.Active)
        {
            throw new BadRequestException("Không được tự khóa hoặc xóa tài khoản Admin đang sử dụng.");
        }

        var user = await _userRepository.GetByIdAsync(targetUserId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            user.Status = request.Status;
            _userRepository.Update(user);

            if (request.Status != UserStatus.Active)
            {
                await RevokeAllActiveRefreshTokensAsync(targetUserId, ct);
            }

            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }

    public async Task SoftDeleteUserAsync(
        Guid currentAdminId,
        Guid targetUserId,
        CancellationToken cancellationToken = default)
    {
        if (currentAdminId == targetUserId)
        {
            throw new BadRequestException("Không được xóa chính tài khoản Admin đang sử dụng.");
        }

        var user = await _userRepository.GetByIdAsync(targetUserId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        if (user.Status == UserStatus.Deleted)
        {
            throw new BadRequestException("Tài khoản này đã bị xóa trước đó.");
        }

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            user.Status = UserStatus.Deleted;
            _userRepository.Update(user);
            await RevokeAllActiveRefreshTokensAsync(targetUserId, ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }

    private async Task RevokeAllActiveRefreshTokensAsync(Guid userId, CancellationToken cancellationToken)
    {
        var activeTokens = await _refreshTokenRepository.GetActiveTokensByUserIdAsync(userId, cancellationToken);
        var now = DateTime.UtcNow;
        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = now;
            _refreshTokenRepository.Update(token);
        }
    }
}
