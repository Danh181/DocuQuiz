using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record DeckRatingStats(double AverageRating, int RatingCount);

public interface IDeckRatingRepository : IGenericRepository<DeckRating>
{
    Task<bool> HasUserRatedDeckAsync(Guid deckId, Guid userId, CancellationToken cancellationToken = default);
    Task<int?> GetUserRatingAsync(Guid deckId, Guid userId, CancellationToken cancellationToken = default);
    Task<DeckRatingStats> GetStatsByDeckIdAsync(Guid deckId, CancellationToken cancellationToken = default);
}
