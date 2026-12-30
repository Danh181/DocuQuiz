using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record BookmarkedDeckProjection(
    Deck Deck,
    string OwnerDisplayName,
    int QuestionCount,
    double AverageRating,
    int RatingCount,
    DateTime BookmarkedAt);

public interface IDeckBookmarkRepository : IGenericRepository<DeckBookmark>
{
    Task<DeckBookmark?> GetAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default);
    Task<HashSet<Guid>> GetBookmarkedDeckIdsAsync(Guid userId, IEnumerable<Guid> deckIds, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<BookmarkedDeckProjection> Items, int TotalCount)> GetPagedByUserAsync(
        Guid userId,
        string? search,
        DeckSourceType? sourceType,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
