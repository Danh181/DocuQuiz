using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class CreditPackageRepository : GenericRepository<CreditPackage>, ICreditPackageRepository
{
    public CreditPackageRepository(AppDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<CreditPackage>> GetActiveOrderedAsync(CancellationToken cancellationToken = default)
        => await DbSet.AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.AmountVnd)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<CreditPackage>> GetAllOrderedAsync(bool? isActive, CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking().AsQueryable();
        if (isActive.HasValue)
        {
            query = query.Where(p => p.IsActive == isActive.Value);
        }

        return await query
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.AmountVnd)
            .ToListAsync(cancellationToken);
    }

    public Task<CreditPackage?> GetByCodeAsync(string normalizedCode, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Code == normalizedCode, cancellationToken);

    public Task<bool> ExistsByCodeAsync(string normalizedCode, Guid? excludeId = null, CancellationToken cancellationToken = default)
        => excludeId.HasValue
            ? DbSet.AnyAsync(p => p.Code == normalizedCode && p.Id != excludeId.Value, cancellationToken)
            : DbSet.AnyAsync(p => p.Code == normalizedCode, cancellationToken);
}
