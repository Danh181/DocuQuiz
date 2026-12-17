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
}
