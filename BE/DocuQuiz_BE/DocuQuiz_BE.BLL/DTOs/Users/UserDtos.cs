using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Users;

public sealed class AdminUserQueryRequest
{
    [MaxLength(100, ErrorMessage = "Từ khóa tìm kiếm tối đa 100 ký tự.")]
    public string? Search { get; set; }

    public UserRole? Role { get; set; }

    public UserStatus? Status { get; set; }

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed class AdminCreateUserRequest : IValidatableObject
{
    [Required(ErrorMessage = "Email là bắt buộc.")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng.")]
    [MaxLength(255, ErrorMessage = "Email tối đa 255 ký tự.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu là bắt buộc.")]
    [StringLength(100, MinimumLength = 6, ErrorMessage = "Mật khẩu phải từ 6 đến 100 ký tự.")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Tên hiển thị là bắt buộc.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Tên hiển thị phải từ 2 đến 150 ký tự.")]
    public string DisplayName { get; set; } = string.Empty;

    [EnumDataType(typeof(UserRole), ErrorMessage = "Role chỉ chấp nhận: User hoặc Admin.")]
    public UserRole Role { get; set; } = UserRole.User;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(DisplayName))
        {
            yield return new ValidationResult("Tên hiển thị không được chỉ chứa khoảng trắng.", [nameof(DisplayName)]);
        }
    }
}

public sealed class AdminUpdateUserRequest : IValidatableObject
{
    [Required(ErrorMessage = "Tên hiển thị là bắt buộc.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Tên hiển thị phải từ 2 đến 150 ký tự.")]
    public string DisplayName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Role là bắt buộc.")]
    [EnumDataType(typeof(UserRole), ErrorMessage = "Role chỉ chấp nhận: User hoặc Admin.")]
    public UserRole Role { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(DisplayName))
        {
            yield return new ValidationResult("Tên hiển thị không được chỉ chứa khoảng trắng.", [nameof(DisplayName)]);
        }
    }
}

public sealed class AdminUpdateUserStatusRequest
{
    [Required(ErrorMessage = "Trạng thái là bắt buộc.")]
    [EnumDataType(typeof(UserStatus), ErrorMessage = "Status chỉ chấp nhận: Active, Locked hoặc Deleted.")]
    public UserStatus Status { get; set; }
}

public sealed record AdminUserSummaryResponse(
    Guid Id,
    string Email,
    string DisplayName,
    UserRole Role,
    UserStatus Status,
    int PaidCredits,
    int DeckCount,
    int PaidOrderCount,
    DateTime CreatedAt);

public sealed record AdminUserDetailResponse(
    Guid Id,
    string Email,
    string DisplayName,
    UserRole Role,
    UserStatus Status,
    UserQuotaResponse Quota,
    int DeckCount,
    int PaidOrderCount,
    DateTime CreatedAt);
