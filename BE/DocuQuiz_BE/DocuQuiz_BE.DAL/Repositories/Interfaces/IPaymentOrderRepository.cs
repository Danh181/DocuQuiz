using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface IPaymentOrderRepository : IGenericRepository<PaymentOrder>
{
    Task<PaymentOrder?> GetByOrderCodeWithUserAsync(string orderCode, CancellationToken cancellationToken = default);
    Task<PaymentOrder?> GetByOrderCodeAsync(string orderCode, CancellationToken cancellationToken = default);
    Task<bool> OrderCodeExistsAsync(string orderCode, CancellationToken cancellationToken = default);
    Task<int> ExpirePendingOrdersBeforeAsync(DateTime cutoffUtc, CancellationToken cancellationToken = default);
    Task<bool> TryMarkAsPaidAsync(Guid orderId, DateTime paidAtUtc, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<PaymentOrder> Items, int TotalCount)> GetPagedByUserIdAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<PaymentOrder> Items, int TotalCount)> GetPagedForAdminAsync(
        string? search,
        PaymentOrderStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
