using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public static class NotificationFactory
{
    public static Notification DeckRated(Guid ownerId, string raterName, string deckTitle, string shareSlug, int stars)
        => Create(
            ownerId,
            NotificationType.DeckRated,
            "Bộ đề của bạn vừa được đánh giá",
            $"{raterName} vừa đánh giá {stars} sao cho bộ đề \"{Shorten(deckTitle, 80)}\".",
            $"/explore/{shareSlug}");

    public static Notification DeckUnpublished(Guid ownerId, Guid deckId, string deckTitle)
        => Create(
            ownerId,
            NotificationType.DeckUnpublished,
            "Bộ đề đã bị ẩn khỏi Explore",
            $"Bộ đề \"{Shorten(deckTitle, 80)}\" của bạn đã bị quản trị viên ẩn khỏi Explore do vi phạm quy định cộng đồng.",
            $"/decks/{deckId}");

    public static Notification ReportSubmitted(Guid reporterId, string deckTitle, string shareSlug)
        => Create(
            reporterId,
            NotificationType.ReportSubmitted,
            "Đã gửi báo cáo vi phạm",
            $"Báo cáo của bạn về bộ đề \"{Shorten(deckTitle, 80)}\" đã được ghi nhận và đang chờ quản trị viên xem xét.",
            $"/explore/{shareSlug}");

    public static Notification ReportDismissed(Guid reporterId, string deckTitle, string shareSlug)
        => Create(
            reporterId,
            NotificationType.ReportDismissed,
            "Kết quả xem xét báo cáo",
            $"Cảm ơn bạn đã báo cáo bộ đề \"{Shorten(deckTitle, 80)}\". Sau khi kiểm tra, chúng tôi nhận thấy nội dung này bình thường và không vi phạm quy định.",
            $"/explore/{shareSlug}");

    public static Notification ReportResolved(Guid reporterId, string deckTitle)
        => Create(
            reporterId,
            NotificationType.ReportResolved,
            "Báo cáo của bạn đã được xử lý",
            $"Cảm ơn bạn đã báo cáo bộ đề \"{Shorten(deckTitle, 80)}\". Chúng tôi đã xác minh và ẩn bộ đề này khỏi Explore.",
            "/explore");

    public static Notification PaymentSucceeded(Guid userId, string orderCode, int creditsAdded, int totalPaidCredits)
        => Create(
            userId,
            NotificationType.PaymentSucceeded,
            "Thanh toán thành công",
            $"Đơn hàng {orderCode} đã thanh toán thành công! Hệ thống đã cộng +{creditsAdded} Credit vào tài khoản (tổng Credit hiện có: {totalPaidCredits}).",
            "/credits");

    public static Notification QuotaDeducted(
        Guid userId,
        Guid deckId,
        string deckTitle,
        string consumedFrom,
        int dailyFreeRemaining,
        int paidCreditsRemaining)
    {
        var isPaid = string.Equals(consumedFrom, "PaidCredits", StringComparison.OrdinalIgnoreCase);
        var message = isPaid
            ? $"Đã trừ 1 Credit để tạo bộ đề \"{Shorten(deckTitle, 80)}\". Số Credit còn lại: {paidCreditsRemaining}."
            : $"Đã sử dụng 1 lượt miễn phí hôm nay để tạo bộ đề \"{Shorten(deckTitle, 80)}\". Còn lại {dailyFreeRemaining} lượt miễn phí hôm nay và {paidCreditsRemaining} Credit.";

        return Create(
            userId,
            NotificationType.QuotaDeducted,
            isPaid ? "Đã trừ 1 Credit tạo Quiz AI" : "Đã sử dụng 1 lượt AI miễn phí",
            message,
            $"/decks/{deckId}");
    }

    public static Notification DailyQuotaReset(Guid userId, DateTime? createdAtUtc = null)
        => Create(
            userId,
            NotificationType.DailyQuotaReset,
            "Đã làm mới 5 lượt AI miễn phí hôm nay",
            "Chào ngày mới! Hệ thống đã làm mới 5 lượt tạo Quiz AI miễn phí cho hôm nay (không cộng dồn từ ngày trước).",
            "/create",
            createdAtUtc);

    private static Notification Create(
        Guid userId,
        NotificationType type,
        string title,
        string message,
        string? linkUrl,
        DateTime? createdAtUtc = null)
        => new()
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Type = type,
            Title = Truncate(title, 150),
            Message = Truncate(message, 500),
            LinkUrl = string.IsNullOrWhiteSpace(linkUrl) ? null : Truncate(linkUrl, 255),
            IsRead = false,
            CreatedAt = createdAtUtc ?? DateTime.UtcNow
        };

    private static string Shorten(string text, int maxLen)
    {
        var trimmed = text.Trim();
        return trimmed.Length <= maxLen ? trimmed : $"{trimmed[..(maxLen - 1)]}…";
    }

    private static string Truncate(string text, int maxLen)
        => text.Length <= maxLen ? text : text[..maxLen];
}
