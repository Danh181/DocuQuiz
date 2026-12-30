using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class DecksController : ControllerBase
{
    private readonly IDeckService _deckService;

    public DecksController(IDeckService deckService)
    {
        _deckService = deckService;
    }

    [HttpGet]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<DeckSummaryResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<DeckSummaryResponse>>>> GetMyDecks(
        [FromQuery] DeckQueryRequest query,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var result = await _deckService.GetMyDecksAsync(userId, query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<DeckSummaryResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách bộ đề thành công.",
            result));
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<DeckDetailResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DeckDetailResponse>>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var deck = await _deckService.GetByIdAsync(id, requesterId, User.IsAdmin(), cancellationToken);
        return Ok(new ApiResponse<DeckDetailResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết bộ đề thành công.",
            deck));
    }

    [HttpGet("share/{shareSlug}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<DeckDetailResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DeckDetailResponse>>> GetByShareSlug(
        string shareSlug,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var deck = await _deckService.GetByShareSlugAsync(shareSlug, requesterId, User.IsAdmin(), cancellationToken);
        return Ok(new ApiResponse<DeckDetailResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết bộ đề thành công.",
            deck));
    }

    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> CreateManualDeck(
        [FromBody] CreateDeckRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _deckService.CreateManualDeckAsync(userId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Tạo bộ đề thành công."));
    }

    [HttpPut("{id:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateDeck(
        Guid id,
        [FromBody] UpdateDeckRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _deckService.UpdateDeckAsync(userId, id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật bộ đề thành công."));
    }

    [HttpPatch("{id:guid}/visibility")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateVisibility(
        Guid id,
        [FromBody] UpdateDeckVisibilityRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _deckService.UpdateVisibilityAsync(userId, id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật trạng thái chia sẻ thành công."));
    }

    [HttpDelete("{id:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> DeleteDeck(Guid id, CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _deckService.DeleteDeckAsync(userId, id, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Xóa bộ đề thành công."));
    }
}
