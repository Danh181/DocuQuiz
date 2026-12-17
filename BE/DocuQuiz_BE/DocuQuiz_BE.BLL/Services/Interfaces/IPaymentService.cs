using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Payments;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IPaymentService
{
    IReadOnlyList<CreditPackageResponse> GetPackages();
    Task<PaymentOrderResponse> CreateOrderAsync(Guid userId, CreatePaymentOrderRequest request, CancellationToken cancellationToken = default);
    Task<PagedResult<PaymentOrderResponse>> GetMyOrdersAsync(Guid userId, PaymentOrderQueryRequest query, CancellationToken cancellationToken = default);
    Task<PaymentOrderResponse> GetMyOrderByCodeAsync(Guid userId, string orderCode, CancellationToken cancellationToken = default);
    Task<SePayWebhookResultResponse> ProcessSePayWebhookAsync(string? authorizationHeader, SePayWebhookRequest request, CancellationToken cancellationToken = default);
}
