using DocuQuiz_BE.BLL.DTOs.Ratings;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class RatingService : IRatingService
{
    private readonly IDeckRepository _deckRepository;
    private readonly IDeckRatingRepository _deckRatingRepository;
    private readonly IUserRepository _userRepository;
    private readonly INotificationRepository _notificationRepository;
    private readonly IUnitOfWork _unitOfWork;

    public RatingService(
        IDeckRepository deckRepository,
        IDeckRatingRepository deckRatingRepository,
        IUserRepository userRepository,
        INotificationRepository notificationRepository,
        IUnitOfWork unitOfWork)
    {
        _deckRepository = deckRepository;
        _deckRatingRepository = deckRatingRepository;
        _userRepository = userRepository;
        _notificationRepository = notificationRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task RateDeckAsync(
        Guid userId,
        Guid deckId,
        RateDeckRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Stars is < 1 or > 5)
        {
            throw new BadRequestException("Số sao đánh giá phải từ 1 đến 5.");
        }

        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken);
        if (deck is null || !deck.IsPublic)
        {
            throw new NotFoundException("Không tìm thấy bộ đề công khai.");
        }

        if (deck.OwnerId == userId)
        {
            throw new BadRequestException("Bạn không thể tự đánh giá bộ đề của chính mình.");
        }

        if (await _deckRatingRepository.HasUserRatedDeckAsync(deckId, userId, cancellationToken))
        {
            throw new ConflictException("Bạn đã đánh giá bộ đề này rồi. Mỗi tài khoản chỉ được đánh giá 1 lần.");
        }

        var rater = await _userRepository.GetByIdAsync(userId, cancellationToken);
        var raterName = string.IsNullOrWhiteSpace(rater?.DisplayName) ? "Một người dùng" : rater.DisplayName;

        var rating = new DeckRating
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            UserId = userId,
            Stars = request.Stars,
            CreatedAt = DateTime.UtcNow
        };

        await _deckRatingRepository.AddAsync(rating, cancellationToken);
        await _notificationRepository.AddAsync(
            Helpers.NotificationFactory.DeckRated(deck.OwnerId, raterName, deck.Title, deck.ShareSlug, request.Stars),
            cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task<DeckRatingSummaryResponse> GetDeckRatingSummaryAsync(
        Guid deckId,
        Guid? requesterUserId,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (!deck.IsPublic && deck.OwnerId != requesterUserId)
        {
            throw new NotFoundException("Không tìm thấy bộ đề.");
        }

        var stats = await _deckRatingRepository.GetStatsByDeckIdAsync(deckId, cancellationToken);
        int? myRating = requesterUserId.HasValue
            ? await _deckRatingRepository.GetUserRatingAsync(deckId, requesterUserId.Value, cancellationToken)
            : null;

        return new DeckRatingSummaryResponse(deckId, stats.AverageRating, stats.RatingCount, myRating);
    }
}
