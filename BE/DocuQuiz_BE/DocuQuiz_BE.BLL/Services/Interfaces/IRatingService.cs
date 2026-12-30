using DocuQuiz_BE.BLL.DTOs.Ratings;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IRatingService
{
    Task RateDeckAsync(Guid userId, Guid deckId, RateDeckRequest request, CancellationToken cancellationToken = default);
    Task<DeckRatingSummaryResponse> GetDeckRatingSummaryAsync(Guid deckId, Guid? requesterUserId, CancellationToken cancellationToken = default);
}
