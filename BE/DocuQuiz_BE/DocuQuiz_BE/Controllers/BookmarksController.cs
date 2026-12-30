using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Bookmarks;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class BookmarksController : ControllerBase
{
    private readonly IBookmarkService _bookmarkService;

    public BookmarksController(IBookmarkService bookmarkService)
    {
        _bookmarkService = bookmarkService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<BookmarkedDeckResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<BookmarkedDeckResponse>>>> GetMyBookmarks(
        [FromQuery] BookmarkQueryRequest query,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var result = await _bookmarkService.GetMyBookmarksAsync(userId, query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<BookmarkedDeckResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách bộ đề đã lưu thành công.",
            result));
    }

    [HttpPost("{deckId:guid}")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> AddBookmark(
        Guid deckId,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _bookmarkService.AddBookmarkAsync(userId, deckId, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Đã lưu bộ đề vào danh sách yêu thích."));
    }

    [HttpDelete("{deckId:guid}")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> RemoveBookmark(
        Guid deckId,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _bookmarkService.RemoveBookmarkAsync(userId, deckId, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đã bỏ lưu bộ đề khỏi danh sách yêu thích."));
    }
}
