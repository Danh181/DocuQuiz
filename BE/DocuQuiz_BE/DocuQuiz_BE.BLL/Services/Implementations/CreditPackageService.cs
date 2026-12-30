using DocuQuiz_BE.BLL.DTOs.Payments;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class CreditPackageService : ICreditPackageService
{
    private readonly ICreditPackageRepository _creditPackageRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreditPackageService(
        ICreditPackageRepository creditPackageRepository,
        IUnitOfWork unitOfWork)
    {
        _creditPackageRepository = creditPackageRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<CreditPackageResponse>> GetActivePackagesAsync(CancellationToken cancellationToken = default)
    {
        var items = await _creditPackageRepository.GetActiveOrderedAsync(cancellationToken);
        return items.Select(MapToResponse).ToList();
    }

    public async Task<IReadOnlyList<CreditPackageResponse>> GetAllPackagesForAdminAsync(bool? isActive, CancellationToken cancellationToken = default)
    {
        var items = await _creditPackageRepository.GetAllOrderedAsync(isActive, cancellationToken);
        return items.Select(MapToResponse).ToList();
    }

    public async Task<CreditPackageResponse> GetPackageByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var pkg = await _creditPackageRepository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói Credit.");

        return MapToResponse(pkg);
    }

    public async Task CreatePackageAsync(CreateCreditPackageRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (await _creditPackageRepository.ExistsByCodeAsync(normalizedCode, excludeId: null, cancellationToken))
        {
            throw new ConflictException($"Mã gói '{normalizedCode}' đã tồn tại.");
        }

        var entity = new CreditPackage
        {
            Id = Guid.NewGuid(),
            Code = normalizedCode,
            Name = request.Name.Trim(),
            Credits = request.Credits,
            AmountVnd = request.AmountVnd,
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            IsActive = request.IsActive,
            DisplayOrder = request.DisplayOrder,
            CreatedAt = DateTime.UtcNow
        };

        await _creditPackageRepository.AddAsync(entity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdatePackageAsync(Guid id, UpdateCreditPackageRequest request, CancellationToken cancellationToken = default)
    {
        var pkg = await _creditPackageRepository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói Credit.");

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (await _creditPackageRepository.ExistsByCodeAsync(normalizedCode, excludeId: id, cancellationToken))
        {
            throw new ConflictException($"Mã gói '{normalizedCode}' đã được sử dụng bởi gói khác.");
        }

        pkg.Code = normalizedCode;
        pkg.Name = request.Name.Trim();
        pkg.Credits = request.Credits;
        pkg.AmountVnd = request.AmountVnd;
        pkg.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        pkg.IsActive = request.IsActive;
        pkg.DisplayOrder = request.DisplayOrder;

        _creditPackageRepository.Update(pkg);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdatePackageStatusAsync(Guid id, UpdateCreditPackageStatusRequest request, CancellationToken cancellationToken = default)
    {
        var pkg = await _creditPackageRepository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói Credit.");

        pkg.IsActive = request.IsActive;
        _creditPackageRepository.Update(pkg);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task SoftDeletePackageAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var pkg = await _creditPackageRepository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói Credit.");

        if (!pkg.IsActive)
        {
            throw new BadRequestException("Gói Credit này đã bị tắt trước đó.");
        }

        pkg.IsActive = false;
        _creditPackageRepository.Update(pkg);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private static CreditPackageResponse MapToResponse(CreditPackage pkg)
        => new(
            pkg.Id,
            pkg.Code,
            pkg.Name,
            pkg.Credits,
            pkg.AmountVnd,
            pkg.Description,
            pkg.IsActive,
            pkg.DisplayOrder,
            pkg.CreatedAt);
}
