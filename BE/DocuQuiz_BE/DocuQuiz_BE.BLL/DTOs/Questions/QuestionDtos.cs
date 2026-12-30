using System.ComponentModel.DataAnnotations;

namespace DocuQuiz_BE.BLL.DTOs.Questions;

public sealed class QuestionUpsertRequest : IValidatableObject
{
    public const int MinOptions = 2;
    public const int MaxOptions = 10;

    [Required(ErrorMessage = "Nội dung câu hỏi là bắt buộc.")]
    [StringLength(2000, MinimumLength = 1, ErrorMessage = "Nội dung câu hỏi phải từ 1 đến 2000 ký tự.")]
    public string Content { get; set; } = string.Empty;

    [Required(ErrorMessage = "Danh sách đáp án là bắt buộc.")]
    public List<string> Options { get; set; } = new();

    [Range(0, MaxOptions - 1, ErrorMessage = "Chỉ số đáp án đúng không hợp lệ.")]
    public int? CorrectOptionIndex { get; set; }

    public List<int>? CorrectOptionIndices { get; set; }

    [MaxLength(2000, ErrorMessage = "Giải thích tối đa 2000 ký tự.")]
    public string? Explanation { get; set; }

    [MaxLength(300, ErrorMessage = "Vị trí nguồn tham khảo tối đa 300 ký tự.")]
    public string? SourceReference { get; set; }

    [Range(0, int.MaxValue, ErrorMessage = "Thứ tự câu hỏi phải lớn hơn hoặc bằng 0.")]
    public int? OrderIndex { get; set; }

    public IReadOnlyList<int> GetResolvedCorrectIndices()
    {
        if (CorrectOptionIndices is { Count: > 0 })
        {
            return CorrectOptionIndices.Distinct().OrderBy(i => i).ToList();
        }

        if (CorrectOptionIndex.HasValue)
        {
            return [CorrectOptionIndex.Value];
        }

        return [];
    }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Content))
        {
            yield return new ValidationResult("Nội dung câu hỏi không được chỉ chứa khoảng trắng.", [nameof(Content)]);
        }

        if (Options is null || Options.Count < MinOptions || Options.Count > MaxOptions)
        {
            yield return new ValidationResult(
                $"Mỗi câu hỏi phải có từ {MinOptions} đến {MaxOptions} đáp án (A đến J).",
                [nameof(Options)]);
            yield break;
        }

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < Options.Count; i++)
        {
            var opt = Options[i];
            if (string.IsNullOrWhiteSpace(opt))
            {
                yield return new ValidationResult($"Đáp án thứ {i + 1} không được để trống.", [nameof(Options)]);
                continue;
            }

            var trimmed = opt.Trim();
            if (trimmed.Length > 1000)
            {
                yield return new ValidationResult($"Đáp án thứ {i + 1} tối đa 1000 ký tự.", [nameof(Options)]);
            }

            if (!seen.Add(trimmed))
            {
                yield return new ValidationResult($"Các đáp án không được trùng nhau (trùng đáp án thứ {i + 1}).", [nameof(Options)]);
            }
        }

        if (CorrectOptionIndices is { Count: > 0 })
        {
            if (CorrectOptionIndices.Distinct().Count() != CorrectOptionIndices.Count)
            {
                yield return new ValidationResult(
                    "Danh sách CorrectOptionIndices không được chứa đáp án trùng lặp.",
                    [nameof(CorrectOptionIndices)]);
            }

            if (CorrectOptionIndices.Any(idx => idx < 0 || idx >= Options.Count))
            {
                yield return new ValidationResult(
                    $"Mọi chỉ số trong CorrectOptionIndices phải nằm trong khoảng từ 0 đến {Options.Count - 1}.",
                    [nameof(CorrectOptionIndices)]);
            }
        }
        else if (CorrectOptionIndex.HasValue)
        {
            if (CorrectOptionIndex.Value < 0 || CorrectOptionIndex.Value >= Options.Count)
            {
                yield return new ValidationResult(
                    $"CorrectOptionIndex phải nằm trong khoảng từ 0 đến {Options.Count - 1}.",
                    [nameof(CorrectOptionIndex)]);
            }
        }
        else
        {
            yield return new ValidationResult(
                "Phải chọn ít nhất 1 đáp án đúng (CorrectOptionIndices hoặc CorrectOptionIndex).",
                [nameof(CorrectOptionIndices)]);
        }
    }
}

public sealed class BulkCreateQuestionsRequest : IValidatableObject
{
    [Required(ErrorMessage = "Danh sách câu hỏi là bắt buộc.")]
    [MinLength(1, ErrorMessage = "Phải có ít nhất 1 câu hỏi.")]
    [MaxLength(100, ErrorMessage = "Chỉ được thêm tối đa 100 câu hỏi mỗi lần.")]
    public List<QuestionUpsertRequest> Questions { get; set; } = new();

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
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

public sealed class ReorderQuestionsRequest : IValidatableObject
{
    [Required(ErrorMessage = "Danh sách QuestionIds là bắt buộc.")]
    [MinLength(1, ErrorMessage = "Danh sách QuestionIds không được rỗng.")]
    public List<Guid> QuestionIds { get; set; } = new();

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (QuestionIds is null)
        {
            yield break;
        }

        if (QuestionIds.Any(id => id == Guid.Empty))
        {
            yield return new ValidationResult("Danh sách chứa QuestionId không hợp lệ (Guid rỗng).", [nameof(QuestionIds)]);
        }

        if (QuestionIds.Distinct().Count() != QuestionIds.Count)
        {
            yield return new ValidationResult("Danh sách QuestionIds không được chứa phần tử trùng lặp.", [nameof(QuestionIds)]);
        }
    }
}

public sealed record QuestionResponse(
    Guid Id,
    Guid DeckId,
    string Content,
    IReadOnlyList<string> Options,
    int CorrectOptionIndex,
    IReadOnlyList<int> CorrectOptionIndices,
    bool IsMultipleChoice,
    string? Explanation,
    string? SourceReference,
    string? FullSourceCitation,
    int OrderIndex);
