using System.ComponentModel.DataAnnotations;
using DocuQuiz_BE.BLL.Services.Helpers;

namespace DocuQuiz_BE.Models;

public sealed class ScanTocFormRequest
{
    [Required(ErrorMessage = "Vui lòng chọn file PDF hoặc DOCX.")]
    public IFormFile File { get; set; } = null!;
}

public sealed class ParseDocWithKeyFormRequest : IValidatableObject
{
    [Required(ErrorMessage = "Vui lòng chọn file PDF hoặc DOCX.")]
    public IFormFile File { get; set; } = null!;

    [Required(ErrorMessage = "Tiêu đề bộ đề là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tiêu đề bộ đề phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "Mô tả tối đa 2000 ký tự.")]
    public string? Description { get; set; }

    [MaxLength(255, ErrorMessage = "Tên tài liệu gốc tối đa 255 ký tự.")]
    public string? SourceDocumentName { get; set; }

    public bool IsPublic { get; set; }

    [Range(5, 100, ErrorMessage = "MaxQuestions phải từ 5 đến 100.")]
    public int MaxQuestions { get; set; } = 20;

    public Guid? ReplaceDeckId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            yield return new ValidationResult("Tiêu đề bộ đề không được chỉ chứa khoảng trắng.", [nameof(Title)]);
        }

        if (ReplaceDeckId.HasValue && ReplaceDeckId.Value == Guid.Empty)
        {
            yield return new ValidationResult("ReplaceDeckId không hợp lệ.", [nameof(ReplaceDeckId)]);
        }
    }
}

public sealed class GenerateFromRawDocFormRequest : IValidatableObject
{
    [Required(ErrorMessage = "Vui lòng chọn file PDF hoặc DOCX.")]
    public IFormFile File { get; set; } = null!;

    [Required(ErrorMessage = "Tiêu đề bộ đề là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tiêu đề bộ đề phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "Mô tả tối đa 2000 ký tự.")]
    public string? Description { get; set; }

    [MaxLength(255, ErrorMessage = "Tên tài liệu gốc tối đa 255 ký tự.")]
    public string? SourceDocumentName { get; set; }

    public bool IsPublic { get; set; }

    [Range(1, 10000, ErrorMessage = "StartPage phải từ 1 trở lên.")]
    public int StartPage { get; set; } = 1;

    [Range(1, 10000, ErrorMessage = "EndPage phải từ 1 trở lên.")]
    public int EndPage { get; set; } = 1;

    [Range(5, 100, ErrorMessage = "QuestionCount phải từ 5 đến 100.")]
    public int QuestionCount { get; set; } = 15;

    [RegularExpression("^(Easy|Medium|Hard)$", ErrorMessage = "Difficulty chỉ chấp nhận: Easy, Medium, Hard.")]
    public string Difficulty { get; set; } = "Medium";

    [Required(ErrorMessage = "Ngôn ngữ là bắt buộc.")]
    [StringLength(50, MinimumLength = 2, ErrorMessage = "Ngôn ngữ phải từ 2 đến 50 ký tự.")]
    [RegularExpression(@"^[\p{L}\p{N}\s\-_()]+$", ErrorMessage = "Tên hoặc mã ngôn ngữ không hợp lệ.")]
    public string Language { get; set; } = "vi";

    public Guid? ReplaceDeckId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            yield return new ValidationResult("Tiêu đề bộ đề không được chỉ chứa khoảng trắng.", [nameof(Title)]);
        }

        if (EndPage < StartPage)
        {
            yield return new ValidationResult("EndPage phải lớn hơn hoặc bằng StartPage.", [nameof(EndPage)]);
        }
        else if (EndPage - StartPage + 1 > DocumentParser.MaxRawDocPageSpan)
        {
            yield return new ValidationResult($"Chỉ được chọn tối đa {DocumentParser.MaxRawDocPageSpan} trang mỗi lượt.", [nameof(EndPage)]);
        }

        if (ReplaceDeckId.HasValue && ReplaceDeckId.Value == Guid.Empty)
        {
            yield return new ValidationResult("ReplaceDeckId không hợp lệ.", [nameof(ReplaceDeckId)]);
        }
    }
}

public sealed class GenerateFromImagesFormRequest : IValidatableObject
{
    [Required(ErrorMessage = "Vui lòng tải lên từ 1 đến 10 ảnh.")]
    [MinLength(1, ErrorMessage = "Vui lòng tải lên ít nhất 1 ảnh.")]
    [MaxLength(DocumentParser.MaxImagesPerRequest, ErrorMessage = "Chỉ được tải lên tối đa 10 ảnh mỗi lượt.")]
    public List<IFormFile> Images { get; set; } = new();

    [Required(ErrorMessage = "Tiêu đề bộ đề là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tiêu đề bộ đề phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "Mô tả tối đa 2000 ký tự.")]
    public string? Description { get; set; }

    [MaxLength(255, ErrorMessage = "Tên tài liệu gốc tối đa 255 ký tự.")]
    public string? SourceDocumentName { get; set; }

    public bool IsPublic { get; set; }

    [Range(5, 60, ErrorMessage = "QuestionCount phải từ 5 đến 60.")]
    public int QuestionCount { get; set; } = 10;

    [RegularExpression("^(Easy|Medium|Hard)$", ErrorMessage = "Difficulty chỉ chấp nhận: Easy, Medium, Hard.")]
    public string Difficulty { get; set; } = "Medium";

    [Required(ErrorMessage = "Ngôn ngữ là bắt buộc.")]
    [StringLength(50, MinimumLength = 2, ErrorMessage = "Ngôn ngữ phải từ 2 đến 50 ký tự.")]
    [RegularExpression(@"^[\p{L}\p{N}\s\-_()]+$", ErrorMessage = "Tên hoặc mã ngôn ngữ không hợp lệ.")]
    public string Language { get; set; } = "vi";

    public Guid? ReplaceDeckId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            yield return new ValidationResult("Tiêu đề bộ đề không được chỉ chứa khoảng trắng.", [nameof(Title)]);
        }

        if (ReplaceDeckId.HasValue && ReplaceDeckId.Value == Guid.Empty)
        {
            yield return new ValidationResult("ReplaceDeckId không hợp lệ.", [nameof(ReplaceDeckId)]);
        }
    }
}
