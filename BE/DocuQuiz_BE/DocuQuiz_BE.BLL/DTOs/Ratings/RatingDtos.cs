using System.ComponentModel.DataAnnotations;

namespace DocuQuiz_BE.BLL.DTOs.Ratings;

public sealed class RateDeckRequest
{
    [Required(ErrorMessage = "Số sao đánh giá là bắt buộc.")]
    [Range(1, 5, ErrorMessage = "Số sao đánh giá phải từ 1 đến 5.")]
    public int Stars { get; set; }
}

public sealed record DeckRatingSummaryResponse(
    Guid DeckId,
    double AverageRating,
    int RatingCount,
    int? MyRating);
