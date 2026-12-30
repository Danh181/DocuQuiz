using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Bookmarks;

public sealed class BookmarkQueryRequest
{
    [MaxLength(100, ErrorMessage = "Từ khóa tìm kiếm tối đa 100 ký tự.")]
    public string? Search { get; set; }

    public DeckSourceType? SourceType { get; set; }

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed record BookmarkedDeckResponse(
    Guid Id,
    Guid OwnerId,
    string OwnerDisplayName,
    string Title,
    string? Description,
    string? SourceDocumentName,
    DeckSourceType SourceType,
    bool IsPublic,
    string ShareSlug,
    int QuestionCount,
    double AverageRating,
    int RatingCount,
    DateTime CreatedAt,
    DateTime BookmarkedAt,
    bool IsBookmarked = true);
