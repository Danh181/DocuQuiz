using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Payments;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IPaymentService
{
    Task<IReadOnlyList<CreditPackageResponse>> GetPackagesAsync(CancellationToken cancellationToken = default);
    Task<PaymentOrderResponse> CreateOrderAsync(Guid userId, CreatePaymentOrderRequest request, string clientIp, CancellationToken cancellationToken = default);
    Task<PagedResult<PaymentOrderResponse>> GetMyOrdersAsync(Guid userId, PaymentOrderQueryRequest query, CancellationToken cancellationToken = default);
    Task<PaymentOrderResponse> GetMyOrderByCodeAsync(Guid userId, string orderCode, CancellationToken cancellationToken = default);
    Task<PagedResult<AdminPaymentOrderResponse>> GetAllOrdersForAdminAsync(AdminPaymentOrderQueryRequest query, CancellationToken cancellationToken = default);
    Task ConfirmOrderManuallyAsync(string orderCode, CancellationToken cancellationToken = default);
    Task<VnPayPaymentResultResponse> ProcessVnPayReturnAsync(IReadOnlyDictionary<string, string> queryParams, CancellationToken cancellationToken = default);
    Task<VnPayIpnResponse> ProcessVnPayIpnAsync(IReadOnlyDictionary<string, string> queryParams, CancellationToken cancellationToken = default);
}
