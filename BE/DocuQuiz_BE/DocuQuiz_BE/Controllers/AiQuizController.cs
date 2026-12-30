using DocuQuiz_BE.BLL.DTOs.AiQuiz;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Common;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/ai-quiz")]
[Authorize]
[EnableRateLimiting(RateLimitPolicies.AiHeavy)]
[Produces("application/json")]
public class AiQuizController : ControllerBase
{
    private readonly IAiQuizService _aiQuizService;

    public AiQuizController(IAiQuizService aiQuizService)
    {
        _aiQuizService = aiQuizService;
    }

    [HttpPost("scan-toc")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(35 * 1024 * 1024)]
    [ProducesResponseType(typeof(ApiResponse<TocScanResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<TocScanResponse>>> ScanToc(
        [FromForm] ScanTocFormRequest request,
        CancellationToken cancellationToken)
    {
        var fileData = await ReadToMemoryAsync(request.File, DocumentParser.MaxDocumentBytes, cancellationToken);
        var result = await _aiQuizService.ScanTocAsync(fileData, cancellationToken);
        return Ok(new ApiResponse<TocScanResponse>(
            StatusCodes.Status200OK,
            "Quét mục lục tài liệu thành công.",
            result));
    }

    [HttpPost("parse-doc-with-key")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(35 * 1024 * 1024)]
    [ProducesResponseType(typeof(ApiResponse<AiGenerateResultResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<AiGenerateResultResponse>>> ParseDocWithKey(
        [FromForm] ParseDocWithKeyFormRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var fileData = await ReadToMemoryAsync(request.File, DocumentParser.MaxDocumentBytes, cancellationToken);

        var command = new ParseDocWithKeyCommand(
            fileData,
            request.Title,
            request.Description,
            request.SourceDocumentName,
            request.IsPublic,
            request.MaxQuestions,
            request.ReplaceDeckId);

        var result = await _aiQuizService.ParseDocWithKeyAsync(userId, command, cancellationToken);
        return Ok(new ApiResponse<AiGenerateResultResponse>(
            StatusCodes.Status200OK,
            "Trích xuất bộ câu hỏi từ tài liệu thành công.",
            result));
    }

    [HttpPost("generate-from-raw-doc")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(35 * 1024 * 1024)]
    [ProducesResponseType(typeof(ApiResponse<AiGenerateResultResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<AiGenerateResultResponse>>> GenerateFromRawDoc(
        [FromForm] GenerateFromRawDocFormRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var fileData = await ReadToMemoryAsync(request.File, DocumentParser.MaxDocumentBytes, cancellationToken);

        var command = new GenerateFromRawDocCommand(
            fileData,
            request.Title,
            request.Description,
            request.SourceDocumentName,
            request.IsPublic,
            request.StartPage,
            request.EndPage,
            request.QuestionCount,
            request.Difficulty,
            request.Language,
            request.ReplaceDeckId);

        var result = await _aiQuizService.GenerateFromRawDocAsync(userId, command, cancellationToken);
        return Ok(new ApiResponse<AiGenerateResultResponse>(
            StatusCodes.Status200OK,
            "Tạo bộ câu hỏi từ tài liệu thành công.",
            result));
    }

    [HttpPost("generate-from-images")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(55 * 1024 * 1024)]
    [ProducesResponseType(typeof(ApiResponse<AiGenerateResultResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<AiGenerateResultResponse>>> GenerateFromImages(
        [FromForm] GenerateFromImagesFormRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();

        var images = new List<UploadedFileData>(request.Images.Count);
        foreach (var img in request.Images)
        {
            images.Add(await ReadToMemoryAsync(img, DocumentParser.MaxImageBytes, cancellationToken));
        }

        var command = new GenerateFromImagesCommand(
            images,
            request.Title,
            request.Description,
            request.SourceDocumentName,
            request.IsPublic,
            request.QuestionCount,
            request.Difficulty,
            request.Language,
            request.ReplaceDeckId);

        var result = await _aiQuizService.GenerateFromImagesAsync(userId, command, cancellationToken);
        return Ok(new ApiResponse<AiGenerateResultResponse>(
            StatusCodes.Status200OK,
            "Tạo bộ câu hỏi từ hình ảnh thành công.",
            result));
    }

    private static async Task<UploadedFileData> ReadToMemoryAsync(
        IFormFile file,
        long maxBytes,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            throw new BadRequestException("File tải lên bị rỗng.");
        }

        if (file.Length > maxBytes)
        {
            var maxMb = maxBytes / (1024 * 1024);
            throw new BadRequestException($"File '{file.FileName}' vượt quá dung lượng tối đa {maxMb} MB.");
        }

        await using var ms = new MemoryStream((int)file.Length);
        await file.CopyToAsync(ms, cancellationToken);
        return new UploadedFileData(file.FileName, file.ContentType, ms.ToArray());
    }
}
