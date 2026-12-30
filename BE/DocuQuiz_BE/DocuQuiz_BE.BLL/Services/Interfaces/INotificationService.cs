using DocuQuiz_BE.BLL.DTOs.Notifications;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface INotificationService
{
    Task<NotificationListResponse> GetMyNotificationsAsync(Guid userId, NotificationQueryRequest query, CancellationToken cancellationToken = default);
    Task<UnreadNotificationCountResponse> GetUnreadCountAsync(Guid userId, CancellationToken cancellationToken = default);
    Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default);
    Task MarkAllAsReadAsync(Guid userId, CancellationToken cancellationToken = default);
    Task DeleteNotificationAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default);
}
