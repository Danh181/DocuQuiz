using DocuQuiz_BE.BLL.DTOs.Payments;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface ICreditPackageService
{
    Task<IReadOnlyList<CreditPackageResponse>> GetActivePackagesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CreditPackageResponse>> GetAllPackagesForAdminAsync(bool? isActive, CancellationToken cancellationToken = default);
    Task<CreditPackageResponse> GetPackageByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task CreatePackageAsync(CreateCreditPackageRequest request, CancellationToken cancellationToken = default);
    Task UpdatePackageAsync(Guid id, UpdateCreditPackageRequest request, CancellationToken cancellationToken = default);
    Task UpdatePackageStatusAsync(Guid id, UpdateCreditPackageStatusRequest request, CancellationToken cancellationToken = default);
    Task SoftDeletePackageAsync(Guid id, CancellationToken cancellationToken = default);
}
