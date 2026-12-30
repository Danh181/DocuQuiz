using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class PaymentOrderRepository : GenericRepository<PaymentOrder>, IPaymentOrderRepository
{
    public PaymentOrderRepository(AppDbContext context) : base(context)
    {
    }

    public Task<PaymentOrder?> GetByOrderCodeWithUserAsync(string orderCode, CancellationToken cancellationToken = default)
        => DbSet.Include(p => p.User)
            .FirstOrDefaultAsync(p => p.OrderCode == orderCode, cancellationToken);

    public Task<PaymentOrder?> GetByOrderCodeAsync(string orderCode, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .FirstOrDefaultAsync(p => p.OrderCode == orderCode, cancellationToken);

    public Task<bool> OrderCodeExistsAsync(string orderCode, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(p => p.OrderCode == orderCode, cancellationToken);

    public Task<int> ExpirePendingOrdersBeforeAsync(DateTime cutoffUtc, CancellationToken cancellationToken = default)
        => DbSet.Where(p => p.Status == PaymentOrderStatus.Pending && p.CreatedAt <= cutoffUtc)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(p => p.Status, PaymentOrderStatus.Expired),
                cancellationToken);

    public async Task<bool> TryMarkAsPaidAsync(Guid orderId, DateTime paidAtUtc, CancellationToken cancellationToken = default)
    {
        var affected = await DbSet
            .Where(p => p.Id == orderId && p.Status != PaymentOrderStatus.Paid)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(p => p.Status, PaymentOrderStatus.Paid)
                    .SetProperty(p => p.PaidAt, paidAtUtc),
                cancellationToken);

        return affected == 1;
    }

    public async Task<(IReadOnlyList<PaymentOrder> Items, int TotalCount)> GetPagedByUserIdAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking().Where(p => p.UserId == userId);
        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<(IReadOnlyList<PaymentOrder> Items, int TotalCount)> GetPagedForAdminAsync(
        string? search,
        PaymentOrderStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking()
            .Include(p => p.User)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLikePattern(search.Trim())}%";
            query = query.Where(p =>
                EF.Functions.ILike(p.OrderCode, pattern, "\\") ||
                EF.Functions.ILike(p.User.Email, pattern, "\\") ||
                EF.Functions.ILike(PostgresDbFunctions.Unaccent(p.User.DisplayName), PostgresDbFunctions.Unaccent(pattern), "\\"));
        }

        if (status.HasValue)
        {
            query = query.Where(p => p.Status == status.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    private static string EscapeLikePattern(string input)
        => input.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
