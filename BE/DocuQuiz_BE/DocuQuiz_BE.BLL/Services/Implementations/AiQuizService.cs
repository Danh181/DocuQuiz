using System.Text.Json;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.AiQuiz;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class AiQuizService : IAiQuizService
{
    private static readonly HashSet<string> AllowedDifficulties = new(StringComparer.OrdinalIgnoreCase)
    {
        "Easy", "Medium", "Hard"
    };

    private static readonly HashSet<string> AllowedLanguages = new(StringComparer.OrdinalIgnoreCase)
    {
        "vi", "en"
    };

    private readonly IUserRepository _userRepository;
    private readonly IDeckRepository _deckRepository;
    private readonly IQuestionRepository _questionRepository;
    private readonly IDocumentCacheRepository _documentCacheRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IGeminiApiClient _geminiApiClient;

    public AiQuizService(
        IUserRepository userRepository,
        IDeckRepository deckRepository,
        IQuestionRepository questionRepository,
        IDocumentCacheRepository documentCacheRepository,
        IUnitOfWork unitOfWork,
        IGeminiApiClient geminiApiClient)
    {
        _userRepository = userRepository;
        _deckRepository = deckRepository;
        _questionRepository = questionRepository;
        _documentCacheRepository = documentCacheRepository;
        _unitOfWork = unitOfWork;
        _geminiApiClient = geminiApiClient;
    }

    public async Task<TocScanResponse> ScanTocAsync(UploadedFileData file, CancellationToken cancellationToken = default)
    {
        DocumentParser.ValidateDocumentFile(file);
        var hash = DocumentParser.ComputeSha256Hex(file.Content);

        var cached = await _documentCacheRepository.GetByHashAsync(hash, cancellationToken);
        if (cached is not null)
        {
            var cachedPayload = TryDeserializeTocCache(cached.TocJson);
            if (cachedPayload is not null)
            {
                return new TocScanResponse(hash, FromCache: true, cachedPayload.PageCount, cachedPayload.Chapters);
            }
        }

        var scanned = DocumentParser.ScanToc(file);
        var cacheJson = JsonSerializer.Serialize(new CachedTocPayload(scanned.PageCount, scanned.Chapters));

        if (cached is null)
        {
            await _documentCacheRepository.AddAsync(new DocumentCache
            {
                Id = Guid.NewGuid(),
                FileHashSha256 = hash,
                TocJson = cacheJson,
                CreatedAt = DateTime.UtcNow
            }, cancellationToken);

            try
            {
                await _unitOfWork.SaveChangesAsync(cancellationToken);
            }
            catch
            {
                // Ignore race condition if another request inserted the same SHA-256 concurrently.
            }
        }

        return new TocScanResponse(hash, FromCache: false, scanned.PageCount, scanned.Chapters);
    }

    public async Task<AiGenerateResultResponse> ParseDocWithKeyAsync(
        Guid userId,
        ParseDocWithKeyCommand command,
        CancellationToken cancellationToken = default)
    {
        ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
        if (command.MaxQuestions is < 5 or > 50)
        {
            throw new BadRequestException("MaxQuestions phải nằm trong khoảng từ 5 đến 50.");
        }

        var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);
        var text = DocumentParser.ExtractFullText(command.File);

        // If Gemini fails or times out, ExternalServiceException is thrown and quota is NOT deducted.
        var generated = await _geminiApiClient.ParseDocWithKeyAsync(text, command.MaxQuestions, cancellationToken);

        return await CommitGeneratedDeckAndConsumeQuotaAsync(
            user,
            DeckSourceType.DocWithKey,
            command.Title,
            command.Description,
            command.IsPublic,
            command.ReplaceDeckId,
            generated,
            cancellationToken);
    }

    public async Task<AiGenerateResultResponse> GenerateFromRawDocAsync(
        Guid userId,
        GenerateFromRawDocCommand command,
        CancellationToken cancellationToken = default)
    {
        ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
        ValidateGenerationParams(command.QuestionCount, 5, 40, command.Difficulty, command.Language);

        var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);
        var sliceText = DocumentParser.ExtractPageRangeText(command.File, command.StartPage, command.EndPage);

        // If Gemini fails or times out, ExternalServiceException is thrown and quota is NOT deducted.
        var generated = await _geminiApiClient.GenerateFromRawTextAsync(
            sliceText,
            command.QuestionCount,
            command.Difficulty,
            command.Language,
            cancellationToken);

        return await CommitGeneratedDeckAndConsumeQuotaAsync(
            user,
            DeckSourceType.RawDoc,
            command.Title,
            command.Description,
            command.IsPublic,
            command.ReplaceDeckId,
            generated,
            cancellationToken);
    }

    public async Task<AiGenerateResultResponse> GenerateFromImagesAsync(
        Guid userId,
        GenerateFromImagesCommand command,
        CancellationToken cancellationToken = default)
    {
        ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
        ValidateGenerationParams(command.QuestionCount, 5, 30, command.Difficulty, command.Language);

        var validatedImages = DocumentParser.ValidateImageFiles(command.Images);
        var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);

        // If Gemini fails or times out, ExternalServiceException is thrown and quota is NOT deducted.
        var generated = await _geminiApiClient.GenerateFromImagesAsync(
            validatedImages,
            command.QuestionCount,
            command.Difficulty,
            command.Language,
            cancellationToken);

        return await CommitGeneratedDeckAndConsumeQuotaAsync(
            user,
            DeckSourceType.Images,
            command.Title,
            command.Description,
            command.IsPublic,
            command.ReplaceDeckId,
            generated,
            cancellationToken);
    }

    private async Task<User> EnsureUserCanGenerateAsync(
        Guid userId,
        Guid? replaceDeckId,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        if (!QuotaHelper.HasAvailableQuota(user))
        {
            throw new QuotaExceededException();
        }

        if (replaceDeckId.HasValue)
        {
            var existingDeck = await _deckRepository.GetByIdAsync(replaceDeckId.Value, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy bộ đề cần tạo lại (ReplaceDeckId).");

            if (existingDeck.OwnerId != userId)
            {
                throw new ForbiddenException("Bạn không có quyền tạo lại câu hỏi cho bộ đề này.");
            }
        }

        return user;
    }

    private async Task<AiGenerateResultResponse> CommitGeneratedDeckAndConsumeQuotaAsync(
        User user,
        DeckSourceType sourceType,
        string title,
        string? description,
        bool isPublic,
        Guid? replaceDeckId,
        IReadOnlyList<GeneratedQuestionItem> generated,
        CancellationToken cancellationToken)
    {
        var trimmedTitle = title.Trim();
        var trimmedDesc = string.IsNullOrWhiteSpace(description) ? null : description.Trim();

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var trackedUser = await _userRepository.GetByIdAsync(user.Id, ct)
                ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

            if (!QuotaHelper.TryConsumeOneTurn(trackedUser, out var consumedFrom))
            {
                throw new QuotaExceededException();
            }

            _userRepository.Update(trackedUser);

            Deck targetDeck;
            if (replaceDeckId.HasValue)
            {
                targetDeck = await _deckRepository.GetByIdAsync(replaceDeckId.Value, ct)
                    ?? throw new NotFoundException("Không tìm thấy bộ đề cần tạo lại.");

                if (targetDeck.OwnerId != trackedUser.Id)
                {
                    throw new ForbiddenException("Bạn không có quyền tạo lại câu hỏi cho bộ đề này.");
                }

                targetDeck.Title = trimmedTitle;
                targetDeck.Description = trimmedDesc;
                targetDeck.IsPublic = isPublic;
                targetDeck.SourceType = sourceType;
                _deckRepository.Update(targetDeck);

                var oldQuestions = await _questionRepository.GetByDeckIdTrackedAsync(targetDeck.Id, ct);
                if (oldQuestions.Count > 0)
                {
                    _questionRepository.RemoveRange(oldQuestions);
                }
            }
            else
            {
                var shareSlug = await GenerateUniqueShareSlugAsync(trimmedTitle, ct);
                targetDeck = new Deck
                {
                    Id = Guid.NewGuid(),
                    OwnerId = trackedUser.Id,
                    Title = trimmedTitle,
                    Description = trimmedDesc,
                    SourceType = sourceType,
                    IsPublic = isPublic,
                    ShareSlug = shareSlug,
                    CreatedAt = DateTime.UtcNow
                };

                await _deckRepository.AddAsync(targetDeck, ct);
            }

            var newQuestions = generated.Select((item, idx) => new Question
            {
                Id = Guid.NewGuid(),
                DeckId = targetDeck.Id,
                Content = item.Content,
                OptionsJson = EntityMapper.SerializeOptions(item.Options),
                CorrectOptionIndex = item.CorrectOptionIndex,
                Explanation = item.Explanation,
                OrderIndex = idx
            }).ToList();

            await _questionRepository.AddRangeAsync(newQuestions, ct);
            await _unitOfWork.SaveChangesAsync(ct);

            targetDeck.Questions = newQuestions;
            var deckDetail = EntityMapper.ToDeckDetail(targetDeck, trackedUser.DisplayName);
            var quota = EntityMapper.ToQuotaResponse(trackedUser);

            return new AiGenerateResultResponse(deckDetail, newQuestions.Count, consumedFrom, quota);
        }, cancellationToken);
    }

    private async Task<string> GenerateUniqueShareSlugAsync(string title, CancellationToken cancellationToken)
    {
        for (var i = 0; i < 5; i++)
        {
            var candidate = SlugHelper.GenerateShareSlug(title);
            if (!await _deckRepository.ShareSlugExistsAsync(candidate, cancellationToken))
            {
                return candidate;
            }
        }

        return $"{SlugHelper.GenerateRandomToken(12)}-{Guid.NewGuid():N}"[..32];
    }

    private static void ValidateDeckMetadata(string title, string? description, bool isPublic = false)
    {
        if (string.IsNullOrWhiteSpace(title) || title.Trim().Length > 255)
        {
            throw new BadRequestException("Tiêu đề bộ đề là bắt buộc và tối đa 255 ký tự.");
        }

        if (description is not null && description.Trim().Length > 2000)
        {
            throw new BadRequestException("Mô tả bộ đề tối đa 2000 ký tự.");
        }

        if (isPublic)
        {
            ContentModerationHelper.ValidatePublicContent(title, description);
        }
    }

    private static void ValidateGenerationParams(
        int questionCount,
        int minCount,
        int maxCount,
        string difficulty,
        string language)
    {
        if (questionCount < minCount || questionCount > maxCount)
        {
            throw new BadRequestException($"Số lượng câu hỏi phải từ {minCount} đến {maxCount}.");
        }

        if (string.IsNullOrWhiteSpace(difficulty) || !AllowedDifficulties.Contains(difficulty.Trim()))
        {
            throw new BadRequestException("Mức độ khó chỉ chấp nhận: Easy, Medium, Hard.");
        }

        if (string.IsNullOrWhiteSpace(language) || !AllowedLanguages.Contains(language.Trim()))
        {
            throw new BadRequestException("Ngôn ngữ chỉ chấp nhận: vi, en.");
        }
    }

    private static CachedTocPayload? TryDeserializeTocCache(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<CachedTocPayload>(json);
        }
        catch
        {
            return null;
        }
    }

    private sealed record CachedTocPayload(int PageCount, IReadOnlyList<TocChapterItem> Chapters);
}
