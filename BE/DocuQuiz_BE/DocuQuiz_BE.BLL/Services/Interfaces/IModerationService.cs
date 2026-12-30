using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Moderation;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IModerationService
{
    Task<bool> ReportDeckAsync(Guid reporterId, Guid deckId, ReportDeckRequest request, CancellationToken cancellationToken = default);
    Task<PagedResult<ReportedDeckSummaryResponse>> GetReportedDecksAsync(ModerationReportQueryRequest query, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DeckReportItemResponse>> GetDeckReportsAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task ResolveDeckReportsAsync(Guid adminId, Guid deckId, ResolveDeckReportsRequest request, CancellationToken cancellationToken = default);
}
