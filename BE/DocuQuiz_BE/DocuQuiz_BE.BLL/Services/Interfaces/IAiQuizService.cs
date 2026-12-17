using DocuQuiz_BE.BLL.DTOs.AiQuiz;
using DocuQuiz_BE.BLL.Services.Helpers;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IAiQuizService
{
    Task<TocScanResponse> ScanTocAsync(UploadedFileData file, CancellationToken cancellationToken = default);
    Task<AiGenerateResultResponse> ParseDocWithKeyAsync(Guid userId, ParseDocWithKeyCommand command, CancellationToken cancellationToken = default);
    Task<AiGenerateResultResponse> GenerateFromRawDocAsync(Guid userId, GenerateFromRawDocCommand command, CancellationToken cancellationToken = default);
    Task<AiGenerateResultResponse> GenerateFromImagesAsync(Guid userId, GenerateFromImagesCommand command, CancellationToken cancellationToken = default);
}
