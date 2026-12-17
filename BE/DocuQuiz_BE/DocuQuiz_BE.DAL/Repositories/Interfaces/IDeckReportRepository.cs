using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record ReportedDeckProjection(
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

public interface IDeckReportRepository : IGenericRepository<DeckReport>
{
    Task<bool> HasUserReportedDeckAsync(Guid deckId, Guid reporterId, CancellationToken cancellationToken = default);
    Task<int> CountPendingByDeckIdAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task<List<DeckReport>> GetPendingByDeckIdTrackedAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DeckReport>> GetByDeckIdWithReporterAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<ReportedDeckProjection> Items, int TotalCount)> GetPagedReportedDecksAsync(
        DeckReportStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
