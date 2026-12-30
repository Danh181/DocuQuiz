using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.RegularExpressions;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.AiQuiz;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public partial class AiQuizService : IAiQuizService
{
    private const int CurrentTocCacheVersion = 4;
    private const int MaxQuestionsPerDocBatch = 35;
    private const int MaxQuestionsPerImageBatch = 30;
    private const int MaxConcurrentAiBatches = 2;

    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> UserGenerationLocks = new();

    private static readonly HashSet<string> AllowedDifficulties = new(StringComparer.OrdinalIgnoreCase)
    {
        "Easy", "Medium", "Hard"
    };

    private readonly IUserRepository _userRepository;
    private readonly IDeckRepository _deckRepository;
    private readonly IQuestionRepository _questionRepository;
    private readonly IDocumentCacheRepository _documentCacheRepository;
    private readonly INotificationRepository _notificationRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IGeminiApiClient _geminiApiClient;

    public AiQuizService(
        IUserRepository userRepository,
        IDeckRepository deckRepository,
        IQuestionRepository questionRepository,
        IDocumentCacheRepository documentCacheRepository,
        INotificationRepository notificationRepository,
        IUnitOfWork unitOfWork,
        IGeminiApiClient geminiApiClient)
    {
        _userRepository = userRepository;
        _deckRepository = deckRepository;
        _questionRepository = questionRepository;
        _documentCacheRepository = documentCacheRepository;
        _notificationRepository = notificationRepository;
        _unitOfWork = unitOfWork;
        _geminiApiClient = geminiApiClient;
    }

    public async Task<TocScanResponse> ScanTocAsync(UploadedFileData file, CancellationToken cancellationToken = default)
    {
        DocumentParser.ValidateDocumentFile(file);
        var hash = DocumentParser.ComputeSha256Hex(file.Content);

        var cached = await _documentCacheRepository.GetByHashTrackedAsync(hash, cancellationToken);
        if (cached is not null)
        {
            var cachedPayload = TryDeserializeTocCache(cached.TocJson);
            if (cachedPayload is not null &&
                cachedPayload.TocVersion >= CurrentTocCacheVersion &&
                cachedPayload.Chapters.Count > 0)
            {
                var docKind = string.IsNullOrWhiteSpace(cachedPayload.DocumentKind)
                    ? DocumentContentKind.TextBased.ToString()
                    : cachedPayload.DocumentKind;

                return new TocScanResponse(hash, FromCache: true, cachedPayload.PageCount, docKind, cachedPayload.Chapters);
            }
        }

        // Step 0 + 3-Tier TOC Detection (Bookmarks -> Explicit MỤC LỤC pages -> Chapters & Sections)
        var probe = DocumentParser.PrepareTocProbe(file);
        var (chapters, shouldCache) = await ResolveChaptersFromProbeAsync(probe, cancellationToken);
        var documentKindStr = probe.DocumentKind.ToString();

        if (shouldCache && chapters.Count > 0)
        {
            var cacheJson = JsonSerializer.Serialize(new CachedTocPayload(
                CurrentTocCacheVersion,
                probe.PageCount,
                documentKindStr,
                chapters));

            try
            {
                if (cached is not null)
                {
                    cached.TocJson = cacheJson;
                    cached.CreatedAt = DateTime.UtcNow;
                    _documentCacheRepository.Update(cached);
                }
                else
                {
                    await _documentCacheRepository.AddAsync(new DocumentCache
                    {
                        Id = Guid.NewGuid(),
                        FileHashSha256 = hash,
                        TocJson = cacheJson,
                        CreatedAt = DateTime.UtcNow
                    }, cancellationToken);
                }

                await _unitOfWork.SaveChangesAsync(cancellationToken);
            }
            catch
            {
                // Ignore race condition if another request updated/inserted the same SHA-256 concurrently.
            }
        }

        return new TocScanResponse(hash, FromCache: false, probe.PageCount, documentKindStr, chapters);
    }

    public Task<AiGenerateResultResponse> ParseDocWithKeyAsync(
        Guid userId,
        ParseDocWithKeyCommand command,
        CancellationToken cancellationToken = default)
        => ExecuteWithUserGenerationLockAsync(userId, async () =>
        {
            ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
            if (command.MaxQuestions is < 5 or > 100)
            {
                throw new BadRequestException("MaxQuestions phải nằm trong khoảng từ 5 đến 100.");
            }

            var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);
            var batches = DocumentParser.ExtractFullContentBatches(command.File, command.MaxQuestions);
            var sourceDocName = ResolveDocumentName(command.SourceDocumentName, command.File.FileName);

            var countsPerBatch = DistributeCountsEvenly(command.MaxQuestions, batches.Count);
            var generated = await RunBatchedGenerationAsync(
                batches.Select((batch, idx) => (batch, countsPerBatch[idx])).ToList(),
                (item, ct) => ParseDocWithKeyBatchAsync(command.File.Content, item.batch, item.Item2, sourceDocName, ct),
                command.MaxQuestions,
                cancellationToken);

            return await CommitGeneratedDeckAndConsumeQuotaAsync(
                user,
                DeckSourceType.DocWithKey,
                command.Title,
                command.Description,
                sourceDocName,
                command.IsPublic,
                command.ReplaceDeckId,
                generated,
                cancellationToken);
        });

    public Task<AiGenerateResultResponse> GenerateFromRawDocAsync(
        Guid userId,
        GenerateFromRawDocCommand command,
        CancellationToken cancellationToken = default)
        => ExecuteWithUserGenerationLockAsync(userId, async () =>
        {
            ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
            ValidateGenerationParams(command.QuestionCount, 5, 100, command.Difficulty, command.Language);

            var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);
            var desiredBatches = Math.Max(1, (int)Math.Ceiling(command.QuestionCount / (double)MaxQuestionsPerDocBatch));
            var batches = DocumentParser.ExtractPageRangeBatches(command.File, command.StartPage, command.EndPage, desiredBatches);
            var sourceDocName = ResolveDocumentName(command.SourceDocumentName, command.File.FileName);

            var countsPerBatch = DistributeCountsEvenly(command.QuestionCount, batches.Count);
            var generated = await RunBatchedGenerationAsync(
                batches.Select((batch, idx) => (batch, countsPerBatch[idx])).ToList(),
                (item, ct) => GenerateForRawExtractedAsync(
                    command.File.Content,
                    item.batch,
                    item.Item2,
                    command.Difficulty,
                    command.Language,
                    sourceDocName,
                    ct),
                command.QuestionCount,
                cancellationToken);

            return await CommitGeneratedDeckAndConsumeQuotaAsync(
                user,
                DeckSourceType.RawDoc,
                command.Title,
                command.Description,
                sourceDocName,
                command.IsPublic,
                command.ReplaceDeckId,
                generated,
                cancellationToken);
        });

    public Task<AiGenerateResultResponse> GenerateFromImagesAsync(
        Guid userId,
        GenerateFromImagesCommand command,
        CancellationToken cancellationToken = default)
        => ExecuteWithUserGenerationLockAsync(userId, async () =>
        {
            ValidateDeckMetadata(command.Title, command.Description, command.IsPublic);
            ValidateGenerationParams(command.QuestionCount, 5, 60, command.Difficulty, command.Language);

            var validatedImages = DocumentParser.ValidateImageFiles(command.Images);
            var user = await EnsureUserCanGenerateAsync(userId, command.ReplaceDeckId, cancellationToken);
            var sourceDocName = ResolveDocumentName(command.SourceDocumentName, fallbackFileName: null);

            IReadOnlyList<GeneratedQuestionItem> generated;
            if (command.QuestionCount <= MaxQuestionsPerImageBatch)
            {
                generated = await _geminiApiClient.GenerateFromImagesAsync(
                    validatedImages,
                    command.QuestionCount,
                    command.Difficulty,
                    command.Language,
                    sourceDocName,
                    cancellationToken);
            }
            else
            {
                var imageGroups = SplitImagesIntoBatches(validatedImages, batchCount: 2);
                var countsPerBatch = DistributeCountsEvenly(command.QuestionCount, imageGroups.Count);
                generated = await RunBatchedGenerationAsync(
                    imageGroups.Select((imgs, idx) => (imgs, countsPerBatch[idx])).ToList(),
                    (item, ct) => _geminiApiClient.GenerateFromImagesAsync(
                        item.imgs,
                        item.Item2,
                        command.Difficulty,
                        command.Language,
                        sourceDocName,
                        ct),
                    command.QuestionCount,
                    cancellationToken);
            }

            return await CommitGeneratedDeckAndConsumeQuotaAsync(
                user,
                DeckSourceType.Images,
                command.Title,
                command.Description,
                sourceDocName,
                command.IsPublic,
                command.ReplaceDeckId,
                generated,
                cancellationToken);
        });

    private async Task<IReadOnlyList<GeneratedQuestionItem>> ParseDocWithKeyBatchAsync(
        byte[] originalFileBytes,
        ExtractedDocumentContent extracted,
        int maxQuestions,
        string? sourceDocName,
        CancellationToken cancellationToken)
    {
        if (extracted.Kind == DocumentContentKind.TextBased)
        {
            return await _geminiApiClient.ParseDocWithKeyAsync(
                extracted.Text!,
                maxQuestions,
                sourceDocName,
                cancellationToken);
        }

        if (extracted.Kind == DocumentContentKind.ScannedPdf && extracted.PdfBytes is not null)
        {
            try
            {
                return await _geminiApiClient.ParseDocWithKeyFromPdfAsync(
                    extracted.PdfBytes,
                    extracted.StartPage,
                    extracted.EndPage,
                    maxQuestions,
                    sourceDocName,
                    cancellationToken);
            }
            catch (ExternalServiceException ex) when (IsRecoverablePdfFormatError(ex.Message))
            {
                var pages = Enumerable.Range(extracted.StartPage, extracted.EndPage - extracted.StartPage + 1).ToList();
                var fallbackImages = DocumentParser.TryExtractPdfPageImages(originalFileBytes, pages, maxImages: 12);
                if (fallbackImages.Count > 0)
                {
                    return await _geminiApiClient.GenerateFromImagesAsync(
                        fallbackImages,
                        maxQuestions,
                        "Medium",
                        "auto",
                        sourceDocName,
                        cancellationToken);
                }
                throw;
            }
        }

        if (extracted.Images is { Count: > 0 })
        {
            return await _geminiApiClient.GenerateFromImagesAsync(
                extracted.Images,
                maxQuestions,
                "Medium",
                "auto",
                sourceDocName,
                cancellationToken);
        }

        throw new BadRequestException("Không trích xuất được nội dung hợp lệ từ tài liệu.");
    }

    private async Task<IReadOnlyList<GeneratedQuestionItem>> RunBatchedGenerationAsync<TBatch>(
        IReadOnlyList<TBatch> batches,
        Func<TBatch, CancellationToken, Task<IReadOnlyList<GeneratedQuestionItem>>> generator,
        int maxTotalQuestions,
        CancellationToken cancellationToken)
    {
        if (batches.Count == 1)
        {
            var singleResult = await generator(batches[0], cancellationToken);
            return DeduplicateAndTrimQuestions(singleResult, maxTotalQuestions);
        }

        using var gate = new SemaphoreSlim(MaxConcurrentAiBatches);
        var batchResults = new IReadOnlyList<GeneratedQuestionItem>?[batches.Count];
        var batchErrors = new Exception?[batches.Count];

        var tasks = batches.Select(async (batch, idx) =>
        {
            await gate.WaitAsync(cancellationToken);
            try
            {
                batchResults[idx] = await generator(batch, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                batchErrors[idx] = ex;
            }
            finally
            {
                gate.Release();
            }
        });

        await Task.WhenAll(tasks);

        var merged = new List<GeneratedQuestionItem>(maxTotalQuestions);
        foreach (var items in batchResults)
        {
            if (items is { Count: > 0 })
            {
                merged.AddRange(items);
            }
        }

        var deduplicated = DeduplicateAndTrimQuestions(merged, maxTotalQuestions);
        if (deduplicated.Count == 0)
        {
            var firstError = batchErrors.FirstOrDefault(e => e is not null);
            if (firstError is not null)
            {
                throw firstError;
            }

            throw new ExternalServiceException("AI không tạo được câu hỏi hợp lệ từ nội dung này. Lượt sử dụng của bạn không bị trừ.");
        }

        return deduplicated;
    }

    private static IReadOnlyList<GeneratedQuestionItem> DeduplicateAndTrimQuestions(
        IReadOnlyList<GeneratedQuestionItem> items,
        int maxTotal)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var unique = new List<GeneratedQuestionItem>(Math.Min(items.Count, maxTotal));

        foreach (var q in items)
        {
            var normalized = string.Join(' ', q.Content.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries));
            if (seen.Add(normalized))
            {
                unique.Add(q);
                if (unique.Count >= maxTotal)
                {
                    break;
                }
            }
        }

        return unique;
    }

    private static int[] DistributeCountsEvenly(int totalCount, int batchCount)
    {
        var count = Math.Max(1, batchCount);
        var result = new int[count];
        var baseSize = totalCount / count;
        var remainder = totalCount % count;

        for (var i = 0; i < count; i++)
        {
            result[i] = Math.Max(1, baseSize + (i < remainder ? 1 : 0));
        }

        return result;
    }

    private static List<IReadOnlyList<(string MimeType, byte[] Content)>> SplitImagesIntoBatches(
        IReadOnlyList<(string MimeType, byte[] Content)> images,
        int batchCount)
    {
        if (images.Count <= 1 || batchCount <= 1)
        {
            return [images, images];
        }

        var actualBatches = Math.Min(batchCount, images.Count);
        var baseSize = images.Count / actualBatches;
        var remainder = images.Count % actualBatches;

        var groups = new List<IReadOnlyList<(string MimeType, byte[] Content)>>(actualBatches);
        var offset = 0;
        for (var i = 0; i < actualBatches; i++)
        {
            var size = baseSize + (i < remainder ? 1 : 0);
            groups.Add(images.Skip(offset).Take(size).ToList());
            offset += size;
        }

        return groups;
    }

    private async Task<IReadOnlyList<GeneratedQuestionItem>> GenerateForRawExtractedAsync(
        byte[] originalFileBytes,
        ExtractedDocumentContent extracted,
        int questionCount,
        string difficulty,
        string language,
        string? sourceDocName,
        CancellationToken cancellationToken)
    {
        if (extracted.Kind == DocumentContentKind.TextBased)
        {
            return await _geminiApiClient.GenerateFromRawTextAsync(
                extracted.Text!,
                questionCount,
                difficulty,
                language,
                sourceDocName,
                cancellationToken);
        }

        if (extracted.Kind == DocumentContentKind.ScannedPdf && extracted.PdfBytes is not null)
        {
            try
            {
                return await _geminiApiClient.GenerateFromRawPdfAsync(
                    extracted.PdfBytes,
                    extracted.StartPage,
                    extracted.EndPage,
                    questionCount,
                    difficulty,
                    language,
                    sourceDocName,
                    cancellationToken);
            }
            catch (ExternalServiceException ex) when (IsRecoverablePdfFormatError(ex.Message))
            {
                var pages = Enumerable.Range(extracted.StartPage, extracted.EndPage - extracted.StartPage + 1).ToList();
                var fallbackImages = DocumentParser.TryExtractPdfPageImages(originalFileBytes, pages, maxImages: 12);
                if (fallbackImages.Count > 0)
                {
                    return await _geminiApiClient.GenerateFromImagesAsync(
                        fallbackImages,
                        questionCount,
                        difficulty,
                        language,
                        sourceDocName,
                        cancellationToken);
                }
                throw;
            }
        }

        if (extracted.Images is { Count: > 0 })
        {
            return await _geminiApiClient.GenerateFromImagesAsync(
                extracted.Images,
                questionCount,
                difficulty,
                language,
                sourceDocName,
                cancellationToken);
        }

        throw new BadRequestException("Khoảng trang/chương đã chọn không có nội dung hợp lệ.");
    }

    private static bool IsRecoverablePdfFormatError(string message)
        => message.Contains("(400)", StringComparison.Ordinal) &&
           !message.Contains("API key", StringComparison.OrdinalIgnoreCase);

    private async Task<(IReadOnlyList<TocChapterItem> Chapters, bool ShouldCache)> ResolveChaptersFromProbeAsync(
        TocProbeResult probe,
        CancellationToken cancellationToken)
    {
        // Tier 1: Direct chapters from PDF Bookmarks or DOCX Headings
        if (probe.DirectChapters is { Count: > 0 })
        {
            return (probe.DirectChapters, true);
        }

        // Tier 2 (Case TextBased): Dedicated MỤC LỤC pages found in text PDF
        if (probe.DocumentKind == DocumentContentKind.TextBased && !string.IsNullOrWhiteSpace(probe.TocPagesText))
        {
            var aiChapters = await _geminiApiClient.ExtractTocFromTextAsync(
                probe.TocPagesText,
                probe.OffsetHintText,
                probe.PageCount,
                cancellationToken);

            if (aiChapters.Count > 0)
            {
                return (aiChapters, true);
            }
        }

        // Tier 2 (Case ScannedPdf): Send front + back pages mini-PDF (with automatic page-image fallback) to Gemini to read MỤC LỤC
        if (probe.DocumentKind == DocumentContentKind.ScannedPdf)
        {
            if (probe.ProbePdfBytes is not null && probe.ProbePdfOriginalPages is { Count: > 0 })
            {
                var aiChapters = await _geminiApiClient.ExtractTocFromScannedPdfAsync(
                    probe.ProbePdfBytes,
                    probe.ProbePdfOriginalPages,
                    probe.PageCount,
                    cancellationToken);

                if (aiChapters.Count > 0)
                {
                    return (aiChapters, true);
                }

                // Retry via embedded page images if Gemini rejected the sliced PDF stream
                var retryImages = DocumentParser.TryExtractPdfPageImages(probe.ProbePdfBytes, Enumerable.Range(1, probe.ProbePdfOriginalPages.Count).ToList(), maxImages: 14);
                if (retryImages.Count > 0)
                {
                    aiChapters = await _geminiApiClient.ExtractTocFromImagesAsync(
                        retryImages,
                        probe.ProbePdfOriginalPages,
                        probe.PageCount,
                        cancellationToken);

                    if (aiChapters.Count > 0)
                    {
                        return (aiChapters, true);
                    }
                }
            }
            else if (probe.ProbeImages is { Count: > 0 } && probe.ProbePdfOriginalPages is { Count: > 0 })
            {
                var aiChapters = await _geminiApiClient.ExtractTocFromImagesAsync(
                    probe.ProbeImages,
                    probe.ProbePdfOriginalPages,
                    probe.PageCount,
                    cancellationToken);

                if (aiChapters.Count > 0)
                {
                    return (aiChapters, true);
                }
            }

            // Do NOT cache generic fallback chunks for a scanned PDF when AI TOC extraction failed!
            return (probe.FallbackTextChapters ?? [], false);
        }

        // Tier 3 (TextBased fallback): cache only if real headings were found, not generic "Phần X (Trang ...)" chunks
        var fallback = probe.FallbackTextChapters ?? [];
        var looksLikeGenericChunks = fallback.Count > 0 && fallback.All(c => c.Title.StartsWith("Phần ", StringComparison.Ordinal) && c.Title.Contains("(Trang ", StringComparison.Ordinal));
        return (fallback, !looksLikeGenericChunks);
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
        string? sourceDocumentName,
        bool isPublic,
        Guid? replaceDeckId,
        IReadOnlyList<GeneratedQuestionItem> generated,
        CancellationToken cancellationToken)
    {
        var trimmedTitle = title.Trim();
        var trimmedDesc = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        var effectiveIsPublic = isPublic && !ContainsUnsafeGeneratedQuestions(generated);

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var trackedUser = await _userRepository.GetByIdAsync(user.Id, ct)
                ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

            var wasDailyReset = QuotaHelper.RefreshIfNeeded(trackedUser);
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
                targetDeck.SourceDocumentName = sourceDocumentName;
                targetDeck.IsPublic = effectiveIsPublic;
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
                    SourceDocumentName = sourceDocumentName,
                    SourceType = sourceType,
                    IsPublic = effectiveIsPublic,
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
                CorrectOptionIndex = item.CorrectOptionIndices[0],
                CorrectOptionIndicesJson = EntityMapper.SerializeCorrectIndices(item.CorrectOptionIndices),
                Explanation = item.Explanation,
                SourceReference = item.SourceReference,
                OrderIndex = idx
            }).ToList();

            await _questionRepository.AddRangeAsync(newQuestions, ct);

            if (wasDailyReset)
            {
                await _notificationRepository.AddAsync(
                    NotificationFactory.DailyQuotaReset(trackedUser.Id, DateTime.UtcNow.AddMilliseconds(-50)),
                    ct);
            }

            await _notificationRepository.AddAsync(
                NotificationFactory.QuotaDeducted(
                    trackedUser.Id,
                    targetDeck.Id,
                    targetDeck.Title,
                    consumedFrom,
                    QuotaHelper.GetDailyFreeRemaining(trackedUser),
                    trackedUser.PaidCredits),
                ct);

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

    private static string? ResolveDocumentName(string? explicitName, string? fallbackFileName)
    {
        if (!string.IsNullOrWhiteSpace(explicitName))
        {
            var trimmed = explicitName.Trim();
            return trimmed.Length > 255 ? trimmed[..255] : trimmed;
        }

        if (string.IsNullOrWhiteSpace(fallbackFileName))
        {
            return null;
        }

        var withoutExt = Path.GetFileNameWithoutExtension(fallbackFileName);
        if (string.IsNullOrWhiteSpace(withoutExt))
        {
            return null;
        }

        var cleaned = string.Join(' ', withoutExt
            .Replace('_', ' ')
            .Replace('-', ' ')
            .Split(' ', StringSplitOptions.RemoveEmptyEntries));

        if (string.IsNullOrWhiteSpace(cleaned))
        {
            return null;
        }

        return cleaned.Length > 255 ? cleaned[..255] : cleaned;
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

        var lang = language?.Trim() ?? string.Empty;
        if (lang.Length < 2 || lang.Length > 50 || !SafeLanguageRegex().IsMatch(lang))
        {
            throw new BadRequestException("Ngôn ngữ không hợp lệ (2–50 ký tự, ví dụ: auto, vi, en, zh, ja, ko, fr, Tiếng Nhật...).");
        }
    }

    private static async Task<T> ExecuteWithUserGenerationLockAsync<T>(Guid userId, Func<Task<T>> action)
    {
        var gate = UserGenerationLocks.GetOrAdd(userId, _ => new SemaphoreSlim(1, 1));
        if (!gate.Wait(0))
        {
            throw new TooManyRequestsException("Bạn đang có một yêu cầu tạo Quiz bằng AI đang được xử lý. Vui lòng chờ hoàn tất trước khi tạo tiếp.");
        }

        try
        {
            return await action();
        }
        finally
        {
            gate.Release();
        }
    }

    private static bool ContainsUnsafeGeneratedQuestions(IReadOnlyList<GeneratedQuestionItem> items)
    {
        foreach (var item in items)
        {
            if (ContentModerationHelper.ContainsForbiddenContent(item.Content) ||
                ContentModerationHelper.ContainsForbiddenContent(item.Explanation) ||
                ContentModerationHelper.ContainsForbiddenContent(item.SourceReference))
            {
                return true;
            }

            foreach (var opt in item.Options)
            {
                if (ContentModerationHelper.ContainsForbiddenContent(opt))
                {
                    return true;
                }
            }
        }

        return false;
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

    [GeneratedRegex(@"^[\p{L}\p{N}\s\-_()]+$")]
    private static partial Regex SafeLanguageRegex();

    private sealed record CachedTocPayload(
        int TocVersion,
        int PageCount,
        string? DocumentKind,
        IReadOnlyList<TocChapterItem> Chapters);
}
