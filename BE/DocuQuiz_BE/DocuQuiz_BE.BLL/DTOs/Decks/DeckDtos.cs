using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.BLL.DTOs.Questions;
using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.DTOs.Decks;

public sealed class CreateDeckRequest : IValidatableObject
{
    [Required(ErrorMessage = "Tiêu đề bộ đề là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tiêu đề bộ đề phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "Mô tả tối đa 2000 ký tự.")]
    public string? Description { get; set; }

    [MaxLength(255, ErrorMessage = "Tên tài liệu gốc tối đa 255 ký tự.")]
    public string? SourceDocumentName { get; set; }

    public bool IsPublic { get; set; }

    [MaxLength(100, ErrorMessage = "Chỉ được tạo tối đa 100 câu hỏi ban đầu trong một lần.")]
    public List<QuestionUpsertRequest>? Questions { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            yield return new ValidationResult("Tiêu đề bộ đề không được chỉ chứa khoảng trắng.", [nameof(Title)]);
        }

        if (Questions is null)
        {
            yield break;
        }

        for (var i = 0; i < Questions.Count; i++)
        {
            var item = Questions[i];
            var results = new List<ValidationResult>();
            if (!Validator.TryValidateObject(item, new ValidationContext(item), results, validateAllProperties: true))
            {
                foreach (var err in results)
                {
                    yield return new ValidationResult(
                        $"Câu {i + 1}: {err.ErrorMessage}",
                        err.MemberNames.Select(m => $"Questions[{i}].{m}"));
                }
            }
        }
    }
}

public sealed class UpdateDeckRequest : IValidatableObject
{
    [Required(ErrorMessage = "Tiêu đề bộ đề là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tiêu đề bộ đề phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "Mô tả tối đa 2000 ký tự.")]
    public string? Description { get; set; }

    [MaxLength(255, ErrorMessage = "Tên tài liệu gốc tối đa 255 ký tự.")]
    public string? SourceDocumentName { get; set; }

    public bool IsPublic { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            yield return new ValidationResult("Tiêu đề bộ đề không được chỉ chứa khoảng trắng.", [nameof(Title)]);
        }
    }
}

public sealed class UpdateDeckVisibilityRequest
{
    public bool IsPublic { get; set; }
}

public sealed class DeckQueryRequest
{
    [MaxLength(100, ErrorMessage = "Từ khóa tìm kiếm tối đa 100 ký tự.")]
    public string? Search { get; set; }

    public DeckSourceType? SourceType { get; set; }

    public bool? IsPublic { get; set; }

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed class ExploreQueryRequest
{
    [MaxLength(100, ErrorMessage = "Từ khóa tìm kiếm tối đa 100 ký tự.")]
    public string? Search { get; set; }

    public DeckSourceType? SourceType { get; set; }

    [RegularExpression("^(newest|oldest|mostQuestions|topRated)$", ErrorMessage = "SortBy chỉ chấp nhận: newest, oldest, mostQuestions, topRated.")]
    public string SortBy { get; set; } = "newest";

    [Range(1, 10000, ErrorMessage = "Số trang phải từ 1 trở lên.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "Số phần tử mỗi trang phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}

public sealed record DeckSummaryResponse(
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
    bool IsBookmarked = false);

public sealed record DeckDetailResponse(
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
    IReadOnlyList<QuestionResponse> Questions,
    bool IsBookmarked = false);
