using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface INotificationRepository : IGenericRepository<Notification>
{
    Task<(IReadOnlyList<Notification> Items, int TotalCount)> GetPagedByUserIdAsync(
        Guid userId,
        bool? unreadOnly,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<int> CountUnreadByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<Notification?> GetByIdAndUserIdAsync(Guid id, Guid userId, CancellationToken cancellationToken = default);
    Task<int> MarkAllAsReadByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
}
