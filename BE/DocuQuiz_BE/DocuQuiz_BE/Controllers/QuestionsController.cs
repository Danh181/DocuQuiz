using DocuQuiz_BE.BLL.DTOs.Questions;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/decks/{deckId:guid}/questions")]
[Produces("application/json")]
public class QuestionsController : ControllerBase
{
    private readonly IQuestionService _questionService;

    public QuestionsController(IQuestionService questionService)
    {
        _questionService = questionService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<QuestionResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<QuestionResponse>>>> GetByDeckId(
        Guid deckId,
        CancellationToken cancellationToken)
    {
        var requesterId = User.GetOptionalUserId();
        var questions = await _questionService.GetByDeckIdAsync(deckId, requesterId, User.IsAdmin(), cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<QuestionResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách câu hỏi thành công.",
            questions));
    }

    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> AddQuestion(
        Guid deckId,
        [FromBody] QuestionUpsertRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _questionService.AddQuestionAsync(userId, deckId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Thêm câu hỏi thành công."));
    }

    [HttpPost("bulk")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> AddBulkQuestions(
        Guid deckId,
        [FromBody] BulkCreateQuestionsRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _questionService.AddBulkQuestionsAsync(userId, deckId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Thêm danh sách câu hỏi thành công."));
    }

    [HttpPut("{questionId:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateQuestion(
        Guid deckId,
        Guid questionId,
        [FromBody] QuestionUpsertRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _questionService.UpdateQuestionAsync(userId, deckId, questionId, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật câu hỏi thành công."));
    }

    [HttpPut("reorder")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ReorderQuestions(
        Guid deckId,
        [FromBody] ReorderQuestionsRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _questionService.ReorderQuestionsAsync(userId, deckId, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Sắp xếp lại thứ tự câu hỏi thành công."));
    }

    [HttpDelete("{questionId:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> DeleteQuestion(
        Guid deckId,
        Guid questionId,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _questionService.DeleteQuestionAsync(userId, deckId, questionId, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Xóa câu hỏi thành công."));
    }
}
