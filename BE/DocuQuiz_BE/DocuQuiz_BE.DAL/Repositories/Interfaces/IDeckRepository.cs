using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record DeckSummaryProjection(
    Deck Deck,
    string OwnerDisplayName,
    int QuestionCount,
    double AverageRating,
    int RatingCount);

public interface IDeckRepository : IGenericRepository<Deck>
{
    Task<Deck?> GetByIdWithDetailsAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Deck?> GetByShareSlugWithDetailsAsync(string shareSlug, CancellationToken cancellationToken = default);
    Task<bool> ShareSlugExistsAsync(string shareSlug, CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<DeckSummaryProjection> Items, int TotalCount)> GetPagedByOwnerAsync(
        Guid ownerId,
        string? search,
        DeckSourceType? sourceType,
        bool? isPublic,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<DeckSummaryProjection> Items, int TotalCount)> GetPagedPublicAsync(
        string? search,
        DeckSourceType? sourceType,
        string sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
