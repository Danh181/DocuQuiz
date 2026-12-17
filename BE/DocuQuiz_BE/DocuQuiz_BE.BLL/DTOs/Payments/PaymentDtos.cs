using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Payments;

public sealed record CreditPackageResponse(
    string Code,
    string Name,
    int Credits,
    long AmountVnd,
    string Description);

public sealed class CreatePaymentOrderRequest
{
    [Required(ErrorMessage = "Mã gói Credit là bắt buộc.")]
    [StringLength(32, MinimumLength = 2, ErrorMessage = "Mã gói Credit không hợp lệ.")]
    public string PackageCode { get; set; } = string.Empty;
}

public sealed class PaymentOrderQueryRequest
{
    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 10;
}

public sealed record PaymentOrderResponse(
    Guid Id,
    string OrderCode,
    long AmountVnd,
    int CreditsAdded,
    PaymentOrderStatus Status,
    string QrImageUrl,
    string TransferContent,
    string BankCode,
    string BankAccountNumber,
    string BankAccountName,
    DateTime CreatedAt,
    DateTime? PaidAt);

public sealed class SePayWebhookRequest
{
    public long Id { get; set; }
    public string? Gateway { get; set; }
    public string? TransactionDate { get; set; }
    public string? AccountNumber { get; set; }
    public string? Code { get; set; }
    public string? Content { get; set; }

    [Required(ErrorMessage = "TransferType là bắt buộc.")]
    public string TransferType { get; set; } = string.Empty;

    [Range(1, long.MaxValue, ErrorMessage = "Số tiền giao dịch phải lớn hơn 0.")]
    public long TransferAmount { get; set; }

    public long Accumulated { get; set; }
    public string? SubAccount { get; set; }
    public string? ReferenceCode { get; set; }
    public string? Description { get; set; }
}

public sealed record SePayWebhookResultResponse(
    bool Success,
    string Message,
    string? OrderCode,
    PaymentOrderStatus? Status);
