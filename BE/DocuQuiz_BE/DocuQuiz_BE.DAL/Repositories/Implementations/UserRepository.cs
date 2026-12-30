using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class UserRepository : GenericRepository<User>, IUserRepository
{
    public UserRepository(AppDbContext context) : base(context)
    {
    }

    public Task<User?> GetByEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default)
        => DbSet.FirstOrDefaultAsync(u => u.Email == normalizedEmail, cancellationToken);

    public Task<User?> GetByGoogleIdAsync(string googleId, CancellationToken cancellationToken = default)
        => DbSet.FirstOrDefaultAsync(u => u.GoogleId == googleId, cancellationToken);

    public Task<bool> ExistsByEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(u => u.Email == normalizedEmail, cancellationToken);

    public Task<int> AddPaidCreditsAtomicallyAsync(Guid userId, int creditsToAdd, CancellationToken cancellationToken = default)
        => DbSet.Where(u => u.Id == userId)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(u => u.PaidCredits, u => u.PaidCredits + creditsToAdd),
                cancellationToken);

    public Task<int> GetPaidCreditsNoTrackingAsync(Guid userId, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.PaidCredits)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<AdminUserProjection?> GetAdminDetailByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new AdminUserProjection(
                u,
                u.Decks.Count,
                u.PaymentOrders.Count(p => p.Status == PaymentOrderStatus.Paid)))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<(IReadOnlyList<AdminUserProjection> Items, int TotalCount)> GetPagedForAdminAsync(
        string? search,
        UserRole? role,
        UserStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLikePattern(search.Trim())}%";
            query = query.Where(u =>
                EF.Functions.ILike(u.Email, pattern, "\\") ||
                EF.Functions.ILike(PostgresDbFunctions.Unaccent(u.DisplayName), PostgresDbFunctions.Unaccent(pattern), "\\"));
        }

        if (role.HasValue)
        {
            query = query.Where(u => u.Role == role.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(u => u.Status == status.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(u => u.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new AdminUserProjection(
                u,
                u.Decks.Count,
                u.PaymentOrders.Count(p => p.Status == PaymentOrderStatus.Paid)))
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    private static string EscapeLikePattern(string input)
        => input.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
