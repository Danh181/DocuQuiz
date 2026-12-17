using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[AllowAnonymous]
[Produces("application/json")]
public class ExploreController : ControllerBase
{
    private readonly IDeckService _deckService;

    public ExploreController(IDeckService deckService)
    {
        _deckService = deckService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<DeckSummaryResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<DeckSummaryResponse>>>> GetPublicDecks(
        [FromQuery] ExploreQueryRequest query,
        CancellationToken cancellationToken)
    {
        var result = await _deckService.GetExploreDecksAsync(query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<DeckSummaryResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách bộ đề công khai thành công.",
            result));
    }

    [HttpGet("{shareSlug}")]
    [ProducesResponseType(typeof(ApiResponse<DeckDetailResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DeckDetailResponse>>> GetPublicDeck(
        string shareSlug,
        CancellationToken cancellationToken)
    {
        var deck = await _deckService.GetPublicDeckBySlugAsync(shareSlug, cancellationToken);
        return Ok(new ApiResponse<DeckDetailResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết bộ đề công khai thành công.",
            deck));
    }
}
