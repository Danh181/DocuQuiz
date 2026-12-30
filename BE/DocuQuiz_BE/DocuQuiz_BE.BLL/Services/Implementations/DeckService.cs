using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class DeckService : IDeckService
{
    private readonly IDeckRepository _deckRepository;
    private readonly IQuestionRepository _questionRepository;
    private readonly IUserRepository _userRepository;
    private readonly IDeckBookmarkRepository _bookmarkRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeckService(
        IDeckRepository deckRepository,
        IQuestionRepository questionRepository,
        IUserRepository userRepository,
        IDeckBookmarkRepository bookmarkRepository,
        IUnitOfWork unitOfWork)
    {
        _deckRepository = deckRepository;
        _questionRepository = questionRepository;
        _userRepository = userRepository;
        _bookmarkRepository = bookmarkRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PagedResult<DeckSummaryResponse>> GetMyDecksAsync(
        Guid ownerId,
        DeckQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _deckRepository.GetPagedByOwnerAsync(
            ownerId,
            query.Search,
            query.SourceType,
            query.IsPublic,
            query.Page,
            query.PageSize,
            cancellationToken);

        var bookmarkedIds = await _bookmarkRepository.GetBookmarkedDeckIdsAsync(
            ownerId,
            items.Select(i => i.Deck.Id),
            cancellationToken);

        return PagedResult<DeckSummaryResponse>.Create(
            items.Select(i => EntityMapper.ToDeckSummary(i, bookmarkedIds.Contains(i.Deck.Id))).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task<DeckDetailResponse> GetByIdAsync(
        Guid deckId,
        Guid? requesterUserId,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdWithDetailsAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (!deck.IsPublic && !isAdmin && deck.OwnerId != requesterUserId)
        {
            if (requesterUserId.HasValue)
            {
                throw new ForbiddenException("Bộ đề này ở chế độ riêng tư.");
            }

            throw new NotFoundException("Không tìm thấy bộ đề.");
        }

        var isBookmarked = requesterUserId.HasValue &&
            await _bookmarkRepository.ExistsAsync(requesterUserId.Value, deck.Id, cancellationToken);

        return EntityMapper.ToDeckDetail(deck, isBookmarked: isBookmarked);
    }

    public async Task<DeckDetailResponse> GetByShareSlugAsync(
        string shareSlug,
        Guid? requesterUserId,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        var normalizedSlug = shareSlug.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedSlug))
        {
            throw new BadRequestException("ShareSlug không hợp lệ.");
        }

        var deck = await _deckRepository.GetByShareSlugWithDetailsAsync(normalizedSlug, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (!deck.IsPublic && !isAdmin && deck.OwnerId != requesterUserId)
        {
            throw new NotFoundException("Bộ đề không tồn tại hoặc đang ở chế độ riêng tư.");
        }

        var isBookmarked = requesterUserId.HasValue &&
            await _bookmarkRepository.ExistsAsync(requesterUserId.Value, deck.Id, cancellationToken);

        return EntityMapper.ToDeckDetail(deck, isBookmarked: isBookmarked);
    }

    public async Task<DeckDetailResponse> CreateManualDeckAsync(
        Guid ownerId,
        CreateDeckRequest request,
        CancellationToken cancellationToken = default)
    {
        var owner = await _userRepository.GetByIdAsync(ownerId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        var title = request.Title.Trim();
        var description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        var sourceDocumentName = string.IsNullOrWhiteSpace(request.SourceDocumentName) ? null : request.SourceDocumentName.Trim();
        if (request.IsPublic)
        {
            ContentModerationHelper.ValidatePublicContent(title, description);
        }

        var shareSlug = await GenerateUniqueShareSlugAsync(title, cancellationToken);

        var deck = new Deck
        {
            Id = Guid.NewGuid(),
            OwnerId = ownerId,
            Title = title,
            Description = description,
            SourceDocumentName = sourceDocumentName,
            SourceType = DeckSourceType.Manual,
            IsPublic = request.IsPublic,
            ShareSlug = shareSlug,
            CreatedAt = DateTime.UtcNow
        };

        var questions = new List<Question>();
        if (request.Questions is { Count: > 0 })
        {
            for (var i = 0; i < request.Questions.Count; i++)
            {
                var q = request.Questions[i];
                var correctIndices = q.GetResolvedCorrectIndices();
                questions.Add(new Question
                {
                    Id = Guid.NewGuid(),
                    DeckId = deck.Id,
                    Content = q.Content.Trim(),
                    OptionsJson = EntityMapper.SerializeOptions(q.Options),
                    CorrectOptionIndex = correctIndices[0],
                    CorrectOptionIndicesJson = EntityMapper.SerializeCorrectIndices(correctIndices),
                    Explanation = string.IsNullOrWhiteSpace(q.Explanation) ? null : q.Explanation.Trim(),
                    SourceReference = string.IsNullOrWhiteSpace(q.SourceReference) ? null : q.SourceReference.Trim(),
                    OrderIndex = q.OrderIndex ?? i
                });
            }
        }

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            await _deckRepository.AddAsync(deck, ct);
            if (questions.Count > 0)
            {
                await _questionRepository.AddRangeAsync(questions, ct);
            }
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);

        deck.Questions = questions;
        return EntityMapper.ToDeckDetail(deck, owner.DisplayName);
    }

    public async Task<DeckDetailResponse> UpdateDeckAsync(
        Guid ownerId,
        Guid deckId,
        UpdateDeckRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (deck.OwnerId != ownerId)
        {
            throw new ForbiddenException("Bạn không có quyền chỉnh sửa bộ đề này.");
        }

        var title = request.Title.Trim();
        var description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        var sourceDocumentName = string.IsNullOrWhiteSpace(request.SourceDocumentName) ? null : request.SourceDocumentName.Trim();
        if (request.IsPublic)
        {
            ContentModerationHelper.ValidatePublicContent(title, description);
        }

        deck.Title = title;
        deck.Description = description;
        deck.SourceDocumentName = sourceDocumentName;
        deck.IsPublic = request.IsPublic;

        _deckRepository.Update(deck);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var updated = await _deckRepository.GetByIdWithDetailsAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        return EntityMapper.ToDeckDetail(updated);
    }

    public async Task<DeckSummaryResponse> UpdateVisibilityAsync(
        Guid ownerId,
        Guid deckId,
        UpdateDeckVisibilityRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (deck.OwnerId != ownerId)
        {
            throw new ForbiddenException("Bạn không có quyền thay đổi trạng thái chia sẻ của bộ đề này.");
        }

        if (request.IsPublic)
        {
            ContentModerationHelper.ValidatePublicContent(deck.Title, deck.Description);
        }

        deck.IsPublic = request.IsPublic;
        _deckRepository.Update(deck);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var updated = await _deckRepository.GetByIdWithDetailsAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        var ratingCount = updated.Ratings.Count;
        var averageRating = ratingCount > 0 ? Math.Round(updated.Ratings.Average(r => (double)r.Stars), 2) : 0.0;

        return new DeckSummaryResponse(
            updated.Id,
            updated.OwnerId,
            updated.Owner.DisplayName,
            updated.Title,
            updated.Description,
            updated.SourceDocumentName,
            updated.SourceType,
            updated.IsPublic,
            updated.ShareSlug,
            updated.Questions.Count,
            averageRating,
            ratingCount,
            updated.CreatedAt);
    }

    public async Task DeleteDeckAsync(Guid ownerId, Guid deckId, CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (deck.OwnerId != ownerId)
        {
            throw new ForbiddenException("Bạn không có quyền xóa bộ đề này.");
        }

        _deckRepository.Remove(deck);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task<PagedResult<DeckSummaryResponse>> GetExploreDecksAsync(
        ExploreQueryRequest query,
        Guid? requesterUserId = null,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _deckRepository.GetPagedPublicAsync(
            query.Search,
            query.SourceType,
            query.SortBy,
            query.Page,
            query.PageSize,
            cancellationToken);

        HashSet<Guid> bookmarkedIds = requesterUserId.HasValue
            ? await _bookmarkRepository.GetBookmarkedDeckIdsAsync(
                requesterUserId.Value,
                items.Select(i => i.Deck.Id),
                cancellationToken)
            : [];

        return PagedResult<DeckSummaryResponse>.Create(
            items.Select(i => EntityMapper.ToDeckSummary(i, bookmarkedIds.Contains(i.Deck.Id))).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task<DeckDetailResponse> GetPublicDeckBySlugAsync(
        string shareSlug,
        Guid? requesterUserId = null,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        var normalizedSlug = shareSlug.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedSlug))
        {
            throw new BadRequestException("ShareSlug không hợp lệ.");
        }

        var deck = await _deckRepository.GetByShareSlugWithDetailsAsync(normalizedSlug, cancellationToken);
        if (deck is null || (!deck.IsPublic && !isAdmin))
        {
            throw new NotFoundException("Không tìm thấy bộ đề công khai.");
        }

        var isBookmarked = requesterUserId.HasValue &&
            await _bookmarkRepository.ExistsAsync(requesterUserId.Value, deck.Id, cancellationToken);

        return EntityMapper.ToDeckDetail(deck, isBookmarked: isBookmarked);
    }

    private async Task<string> GenerateUniqueShareSlugAsync(string title, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < 5; attempt++)
        {
            var candidate = SlugHelper.GenerateShareSlug(title);
            if (!await _deckRepository.ShareSlugExistsAsync(candidate, cancellationToken))
            {
                return candidate;
            }
        }

        return $"{SlugHelper.GenerateRandomToken(12)}-{Guid.NewGuid():N}"[..32];
    }
}
