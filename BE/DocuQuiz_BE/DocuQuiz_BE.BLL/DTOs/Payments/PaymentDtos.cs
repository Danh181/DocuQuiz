using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Payments;

public sealed record CreditPackageResponse(
    Guid Id,
    string Code,
    string Name,
    int Credits,
    long AmountVnd,
    string? Description,
    bool IsActive,
    int DisplayOrder,
    DateTime CreatedAt);

public sealed class CreateCreditPackageRequest : IValidatableObject
{
    [Required(ErrorMessage = "Mã gói là bắt buộc.")]
    [StringLength(32, MinimumLength = 2, ErrorMessage = "Mã gói phải từ 2 đến 32 ký tự.")]
    [RegularExpression(@"^[A-Za-z0-9_-]+$", ErrorMessage = "Mã gói chỉ được chứa chữ cái, chữ số, dấu gạch ngang (-) hoặc gạch dưới (_).")]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Tên gói là bắt buộc.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Tên gói phải từ 2 đến 100 ký tự.")]
    public string Name { get; set; } = string.Empty;

    [Range(1, 100_000, ErrorMessage = "Số Credit phải từ 1 đến 100,000.")]
    public int Credits { get; set; }

    [Range(1_000, 100_000_000, ErrorMessage = "Giá tiền phải từ 1,000 đến 100,000,000 VND.")]
    public long AmountVnd { get; set; }

    [MaxLength(500, ErrorMessage = "Mô tả tối đa 500 ký tự.")]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    [Range(0, 1000, ErrorMessage = "Thứ tự hiển thị phải từ 0 đến 1000.")]
    public int DisplayOrder { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Name))
        {
            yield return new ValidationResult("Tên gói không được chỉ chứa khoảng trắng.", [nameof(Name)]);
        }
    }
}

public sealed class UpdateCreditPackageRequest : IValidatableObject
{
    [Required(ErrorMessage = "Mã gói là bắt buộc.")]
    [StringLength(32, MinimumLength = 2, ErrorMessage = "Mã gói phải từ 2 đến 32 ký tự.")]
    [RegularExpression(@"^[A-Za-z0-9_-]+$", ErrorMessage = "Mã gói chỉ được chứa chữ cái, chữ số, dấu gạch ngang (-) hoặc gạch dưới (_).")]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Tên gói là bắt buộc.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Tên gói phải từ 2 đến 100 ký tự.")]
    public string Name { get; set; } = string.Empty;

    [Range(1, 100_000, ErrorMessage = "Số Credit phải từ 1 đến 100,000.")]
    public int Credits { get; set; }

    [Range(1_000, 100_000_000, ErrorMessage = "Giá tiền phải từ 1,000 đến 100,000,000 VND.")]
    public long AmountVnd { get; set; }

    [MaxLength(500, ErrorMessage = "Mô tả tối đa 500 ký tự.")]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    [Range(0, 1000, ErrorMessage = "Thứ tự hiển thị phải từ 0 đến 1000.")]
    public int DisplayOrder { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Name))
        {
            yield return new ValidationResult("Tên gói không được chỉ chứa khoảng trắng.", [nameof(Name)]);
        }
    }
}

public sealed class UpdateCreditPackageStatusRequest
{
    public bool IsActive { get; set; }
}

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
    string? PaymentUrl,
    DateTime CreatedAt,
    DateTime ExpiresAtUtc,
    DateTime? PaidAt);

public sealed class AdminPaymentOrderQueryRequest
{
    [MaxLength(100, ErrorMessage = "Từ khóa tìm kiếm tối đa 100 ký tự.")]
    public string? Search { get; set; }

    public PaymentOrderStatus? Status { get; set; }

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed record AdminPaymentOrderResponse(
    Guid Id,
    Guid UserId,
    string UserEmail,
    string UserDisplayName,
    string OrderCode,
    long AmountVnd,
    int CreditsAdded,
    PaymentOrderStatus Status,
    DateTime CreatedAt,
    DateTime ExpiresAtUtc,
    DateTime? PaidAt);

public sealed record VnPayPaymentResultResponse(
    bool Success,
    string OrderCode,
    long AmountVnd,
    int CreditsAdded,
    PaymentOrderStatus Status,
    string ResponseCode,
    string? TransactionNo,
    string? BankCode,
    DateTime? PaidAt,
    string Message);

public sealed record VnPayIpnResponse(
    [property: JsonPropertyName("RspCode")] string RspCode,
    [property: JsonPropertyName("Message")] string Message);
