using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Bookmarks;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IBookmarkService
{
    Task<PagedResult<BookmarkedDeckResponse>> GetMyBookmarksAsync(
        Guid userId,
        BookmarkQueryRequest query,
        CancellationToken cancellationToken = default);

    Task AddBookmarkAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default);
    Task RemoveBookmarkAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default);
}
