using DocuQuiz_BE.BLL.DTOs.Notifications;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class NotificationService : INotificationService
{
    private readonly INotificationRepository _notificationRepository;
    private readonly IUnitOfWork _unitOfWork;

    public NotificationService(
        INotificationRepository notificationRepository,
        IUnitOfWork unitOfWork)
    {
        _notificationRepository = notificationRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<NotificationListResponse> GetMyNotificationsAsync(
        Guid userId,
        NotificationQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _notificationRepository.GetPagedByUserIdAsync(
            userId,
            query.UnreadOnly,
            query.Page,
            query.PageSize,
            cancellationToken);

        var unreadCount = await _notificationRepository.CountUnreadByUserIdAsync(userId, cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)query.PageSize);

        var mapped = items.Select(n => new NotificationResponse(
            n.Id,
            n.Type,
            n.Title,
            n.Message,
            n.LinkUrl,
            n.IsRead,
            n.CreatedAt)).ToList();

        return new NotificationListResponse(mapped, query.Page, query.PageSize, totalCount, totalPages, unreadCount);
    }

    public async Task<UnreadNotificationCountResponse> GetUnreadCountAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var count = await _notificationRepository.CountUnreadByUserIdAsync(userId, cancellationToken);
        return new UnreadNotificationCountResponse(count);
    }

    public async Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default)
    {
        var notification = await _notificationRepository.GetByIdAndUserIdAsync(notificationId, userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông báo.");

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            _notificationRepository.Update(notification);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }

    public Task MarkAllAsReadAsync(Guid userId, CancellationToken cancellationToken = default)
        => _notificationRepository.MarkAllAsReadByUserIdAsync(userId, cancellationToken);

    public async Task DeleteNotificationAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default)
    {
        var notification = await _notificationRepository.GetByIdAndUserIdAsync(notificationId, userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông báo.");

        _notificationRepository.Remove(notification);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
