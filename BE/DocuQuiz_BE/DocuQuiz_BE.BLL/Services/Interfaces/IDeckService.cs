using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Decks;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IDeckService
{
    Task<PagedResult<DeckSummaryResponse>> GetMyDecksAsync(Guid ownerId, DeckQueryRequest query, CancellationToken cancellationToken = default);
    Task<DeckDetailResponse> GetByIdAsync(Guid deckId, Guid? requesterUserId, CancellationToken cancellationToken = default);
    Task<DeckDetailResponse> GetByShareSlugAsync(string shareSlug, Guid? requesterUserId, CancellationToken cancellationToken = default);
    Task<DeckDetailResponse> CreateManualDeckAsync(Guid ownerId, CreateDeckRequest request, CancellationToken cancellationToken = default);
    Task<DeckDetailResponse> UpdateDeckAsync(Guid ownerId, Guid deckId, UpdateDeckRequest request, CancellationToken cancellationToken = default);
    Task<DeckSummaryResponse> UpdateVisibilityAsync(Guid ownerId, Guid deckId, UpdateDeckVisibilityRequest request, CancellationToken cancellationToken = default);
    Task DeleteDeckAsync(Guid ownerId, Guid deckId, CancellationToken cancellationToken = default);

    Task<PagedResult<DeckSummaryResponse>> GetExploreDecksAsync(ExploreQueryRequest query, CancellationToken cancellationToken = default);
    Task<DeckDetailResponse> GetPublicDeckBySlugAsync(string shareSlug, CancellationToken cancellationToken = default);
}
