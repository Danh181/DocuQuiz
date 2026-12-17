using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface ICreditPackageRepository : IGenericRepository<CreditPackage>
{
    Task<IReadOnlyList<CreditPackage>> GetActiveOrderedAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CreditPackage>> GetAllOrderedAsync(bool? isActive, CancellationToken cancellationToken = default);
    Task<CreditPackage?> GetByCodeAsync(string normalizedCode, CancellationToken cancellationToken = default);
    Task<bool> ExistsByCodeAsync(string normalizedCode, Guid? excludeId = null, CancellationToken cancellationToken = default);
}
