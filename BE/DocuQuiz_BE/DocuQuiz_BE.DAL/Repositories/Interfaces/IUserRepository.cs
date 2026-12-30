using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record AdminUserProjection(
    User User,
    int DeckCount,
    int PaidOrderCount);

public interface IUserRepository : IGenericRepository<User>
{
    Task<User?> GetByEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<User?> GetByGoogleIdAsync(string googleId, CancellationToken cancellationToken = default);
    Task<bool> ExistsByEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<int> AddPaidCreditsAtomicallyAsync(Guid userId, int creditsToAdd, CancellationToken cancellationToken = default);
    Task<int> GetPaidCreditsNoTrackingAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<AdminUserProjection?> GetAdminDetailByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<AdminUserProjection> Items, int TotalCount)> GetPagedForAdminAsync(
        string? search,
        UserRole? role,
        UserStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
