using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.DTOs.Moderation;
using DocuQuiz_BE.BLL.DTOs.Ratings;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class ExploreController : ControllerBase
{
    private readonly IDeckService _deckService;
    private readonly IRatingService _ratingService;
    private readonly IModerationService _moderationService;

    public ExploreController(
        IDeckService deckService,
        IRatingService ratingService,
        IModerationService moderationService)
    {
        _deckService = deckService;
        _ratingService = ratingService;
        _moderationService = moderationService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<DeckSummaryResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<DeckSummaryResponse>>>> GetPublicDecks(
        [FromQuery] ExploreQueryRequest query,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var result = await _deckService.GetExploreDecksAsync(query, requesterId, cancellationToken);
        return Ok(new ApiResponse<PagedResult<DeckSummaryResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách bộ đề công khai thành công.",
            result));
    }

    [HttpGet("{shareSlug}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<DeckDetailResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DeckDetailResponse>>> GetPublicDeck(
        string shareSlug,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var deck = await _deckService.GetPublicDeckBySlugAsync(shareSlug, requesterId, User.IsAdmin(), cancellationToken);
        return Ok(new ApiResponse<DeckDetailResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết bộ đề công khai thành công.",
            deck));
    }

    [HttpGet("{deckId:guid}/rating")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<DeckRatingSummaryResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DeckRatingSummaryResponse>>> GetDeckRating(
        Guid deckId,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var summary = await _ratingService.GetDeckRatingSummaryAsync(deckId, requesterId, cancellationToken);
        return Ok(new ApiResponse<DeckRatingSummaryResponse>(
            StatusCodes.Status200OK,
            "Lấy thông tin đánh giá thành công.",
            summary));
    }

    [HttpPost("{deckId:guid}/rate")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> RateDeck(
        Guid deckId,
        [FromBody] RateDeckRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _ratingService.RateDeckAsync(userId, deckId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Đánh giá bộ đề thành công."));
    }

    [HttpPost("{deckId:guid}/report")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> ReportDeck(
        Guid deckId,
        [FromBody] ReportDeckRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var autoHidden = await _moderationService.ReportDeckAsync(userId, deckId, request, cancellationToken);
        var message = autoHidden
            ? "Báo cáo đã được ghi nhận. Bộ đề đã tự động tạm ẩn khỏi Explore để chờ quản trị viên kiểm duyệt."
            : "Báo cáo vi phạm đã được gửi thành công.";

        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            message));
    }
}
