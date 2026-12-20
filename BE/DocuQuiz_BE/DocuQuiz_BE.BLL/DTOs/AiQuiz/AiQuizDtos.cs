using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.Services.Helpers;

namespace DocuQuiz_BE.BLL.DTOs.AiQuiz;

public sealed record TocScanResponse(
    string FileHashSha256,
    bool FromCache,
    int PageCount,
    string DocumentKind,
    IReadOnlyList<TocChapterItem> Chapters);

public sealed record ParseDocWithKeyCommand(
    UploadedFileData File,
    string Title,
    string? Description,
    string? SourceDocumentName,
    bool IsPublic,
    int MaxQuestions,
    Guid? ReplaceDeckId);

public sealed record GenerateFromRawDocCommand(
    UploadedFileData File,
    string Title,
    string? Description,
    string? SourceDocumentName,
    bool IsPublic,
    int StartPage,
    int EndPage,
    int QuestionCount,
    string Difficulty,
    string Language,
    Guid? ReplaceDeckId);

public sealed record GenerateFromImagesCommand(
    IReadOnlyList<UploadedFileData> Images,
    string Title,
    string? Description,
    string? SourceDocumentName,
    bool IsPublic,
    int QuestionCount,
    string Difficulty,
    string Language,
    Guid? ReplaceDeckId);

public sealed record AiGenerateResultResponse(
    DeckDetailResponse Deck,
    int GeneratedQuestionCount,
    string QuotaConsumedFrom,
    UserQuotaResponse Quota);
