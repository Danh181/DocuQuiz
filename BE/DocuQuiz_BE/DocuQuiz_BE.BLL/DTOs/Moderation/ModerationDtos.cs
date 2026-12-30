using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Moderation;

public enum ModerationAction
{
    Dismiss,
    Unpublish,
    UnpublishAndLockOwner
}

public sealed class ReportDeckRequest
{
    [Required(ErrorMessage = "Lý do báo cáo là bắt buộc.")]
    [EnumDataType(typeof(DeckReportReason), ErrorMessage = "Lý do báo cáo không hợp lệ.")]
    public DeckReportReason Reason { get; set; }

    [MaxLength(500, ErrorMessage = "Mô tả chi tiết tối đa 500 ký tự.")]
    public string? Details { get; set; }
}

public sealed class ResolveDeckReportsRequest
{
    [Required(ErrorMessage = "Hành động xử lý là bắt buộc.")]
    [EnumDataType(typeof(ModerationAction), ErrorMessage = "Action chỉ chấp nhận: Dismiss, Unpublish hoặc UnpublishAndLockOwner.")]
    public ModerationAction Action { get; set; }
}

public sealed class ModerationReportQueryRequest
{
    public DeckReportStatus? Status { get; set; } = DeckReportStatus.Pending;

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed record ReportedDeckSummaryResponse(
    Guid DeckId,
    string DeckTitle,
    string ShareSlug,
    bool IsPublic,
    Guid OwnerId,
    string OwnerEmail,
    string OwnerDisplayName,
    UserStatus OwnerStatus,
    int ReportCount,
    DateTime LatestReportedAt);

public sealed record DeckReportItemResponse(
    Guid Id,
    Guid DeckId,
    Guid ReporterId,
    string ReporterDisplayName,
    DeckReportReason Reason,
    string? Details,
    DeckReportStatus Status,
    DateTime CreatedAt,
    DateTime? ReviewedAt,
    string? ReviewedByAdminDisplayName);
