using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Moderation;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
[Produces("application/json")]
public class ModerationController : ControllerBase
{
    private readonly IModerationService _moderationService;

    public ModerationController(IModerationService moderationService)
    {
        _moderationService = moderationService;
    }

    [HttpGet("reports")]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<ReportedDeckSummaryResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<ReportedDeckSummaryResponse>>>> GetReportedDecks(
        [FromQuery] ModerationReportQueryRequest query,
        CancellationToken cancellationToken)
    {
        var result = await _moderationService.GetReportedDecksAsync(query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<ReportedDeckSummaryResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách bộ đề bị báo cáo thành công.",
            result));
    }

    [HttpGet("decks/{deckId:guid}/reports")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<DeckReportItemResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DeckReportItemResponse>>>> GetDeckReports(
        Guid deckId,
        CancellationToken cancellationToken)
    {
        var reports = await _moderationService.GetDeckReportsAsync(deckId, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<DeckReportItemResponse>>(
            StatusCodes.Status200OK,
            "Lấy chi tiết báo cáo của bộ đề thành công.",
            reports));
    }

    [HttpPost("decks/{deckId:guid}/resolve")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ResolveDeckReports(
        Guid deckId,
        [FromBody] ResolveDeckReportsRequest request,
        CancellationToken cancellationToken)
    {
        var adminId = User.GetRequiredUserId();
        await _moderationService.ResolveDeckReportsAsync(adminId, deckId, request, cancellationToken);

        var message = request.Action switch
        {
            ModerationAction.Dismiss => "Đã bỏ qua các báo cáo và giữ nguyên bộ đề.",
            ModerationAction.Unpublish => "Đã ẩn bộ đề khỏi Explore và đánh dấu đã xử lý báo cáo.",
            ModerationAction.UnpublishAndLockOwner => "Đã ẩn bộ đề khỏi Explore và khóa tài khoản chủ sở hữu.",
            _ => "Xử lý báo cáo thành công."
        };

        return Ok(new ApiResponse(StatusCodes.Status200OK, message));
    }
}
