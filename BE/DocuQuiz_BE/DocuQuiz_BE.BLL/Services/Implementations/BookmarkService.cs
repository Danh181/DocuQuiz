using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Bookmarks;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class BookmarkService : IBookmarkService
{
    private readonly IDeckBookmarkRepository _bookmarkRepository;
    private readonly IDeckRepository _deckRepository;
    private readonly IUnitOfWork _unitOfWork;

    public BookmarkService(
        IDeckBookmarkRepository bookmarkRepository,
        IDeckRepository deckRepository,
        IUnitOfWork unitOfWork)
    {
        _bookmarkRepository = bookmarkRepository;
        _deckRepository = deckRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PagedResult<BookmarkedDeckResponse>> GetMyBookmarksAsync(
        Guid userId,
        BookmarkQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _bookmarkRepository.GetPagedByUserAsync(
            userId,
            query.Search,
            query.SourceType,
            query.Page,
            query.PageSize,
            cancellationToken);

        return PagedResult<BookmarkedDeckResponse>.Create(
            items.Select(EntityMapper.ToBookmarkedDeck).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task AddBookmarkAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdWithDetailsAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (deck.OwnerId != userId && (!deck.IsPublic || deck.Owner.Status != UserStatus.Active))
        {
            throw new NotFoundException("Không tìm thấy bộ đề công khai để lưu.");
        }

        if (await _bookmarkRepository.ExistsAsync(userId, deckId, cancellationToken))
        {
            throw new ConflictException("Bạn đã lưu bộ đề này trước đó.");
        }

        var bookmark = new DeckBookmark
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            DeckId = deckId,
            CreatedAt = DateTime.UtcNow
        };

        await _bookmarkRepository.AddAsync(bookmark, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveBookmarkAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default)
    {
        var bookmark = await _bookmarkRepository.GetAsync(userId, deckId, cancellationToken)
            ?? throw new NotFoundException("Bộ đề này không có trong danh sách đã lưu của bạn.");

        _bookmarkRepository.Remove(bookmark);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
