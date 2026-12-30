using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Users;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IUserService
{
    Task<PagedResult<AdminUserSummaryResponse>> GetUsersAsync(AdminUserQueryRequest query, CancellationToken cancellationToken = default);
    Task<AdminUserDetailResponse> GetUserByIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task CreateUserAsync(AdminCreateUserRequest request, CancellationToken cancellationToken = default);
    Task UpdateUserAsync(Guid currentAdminId, Guid targetUserId, AdminUpdateUserRequest request, CancellationToken cancellationToken = default);
    Task UpdateUserStatusAsync(Guid currentAdminId, Guid targetUserId, AdminUpdateUserStatusRequest request, CancellationToken cancellationToken = default);
    Task SoftDeleteUserAsync(Guid currentAdminId, Guid targetUserId, CancellationToken cancellationToken = default);
}
