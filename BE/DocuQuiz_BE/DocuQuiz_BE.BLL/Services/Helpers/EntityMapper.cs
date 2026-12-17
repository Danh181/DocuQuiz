using System.Text.Json;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.BLL.DTOs.Decks;
using DocuQuiz_BE.BLL.DTOs.Questions;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public static class EntityMapper
{
    public static UserQuotaResponse ToQuotaResponse(User user)
    {
        var effectiveUsed = QuotaHelper.GetEffectiveDailyFreeUsed(user);
        var freeRemaining = Math.Max(0, QuotaHelper.DailyFreeLimit - effectiveUsed);
        return new UserQuotaResponse(
            DailyFreeLimit: QuotaHelper.DailyFreeLimit,
            DailyFreeUsed: effectiveUsed,
            DailyFreeRemaining: freeRemaining,
            PaidCredits: user.PaidCredits,
            TotalAvailable: freeRemaining + user.PaidCredits,
            NextFreeResetUtc: QuotaHelper.GetNextResetUtc());
    }

    public static UserProfileResponse ToProfileResponse(User user)
        => new(
            user.Id,
            user.Email,
            user.DisplayName,
            user.Role,
            ToQuotaResponse(user),
            user.CreatedAt);

    public static QuestionResponse ToQuestionResponse(Question question)
    {
        var options = DeserializeOptions(question.OptionsJson);
        return new QuestionResponse(
            question.Id,
            question.DeckId,
            question.Content,
            options,
            question.CorrectOptionIndex,
            question.Explanation,
            question.OrderIndex);
    }

    public static DeckSummaryResponse ToDeckSummary(DeckSummaryProjection projection)
        => new(
            projection.Deck.Id,
            projection.Deck.OwnerId,
            projection.OwnerDisplayName,
            projection.Deck.Title,
            projection.Deck.Description,
            projection.Deck.SourceType,
            projection.Deck.IsPublic,
            projection.Deck.ShareSlug,
            projection.QuestionCount,
            projection.AverageRating,
            projection.RatingCount,
            projection.Deck.CreatedAt);

    public static DeckDetailResponse ToDeckDetail(Deck deck, string? ownerDisplayNameOverride = null)
    {
        var questions = deck.Questions
            .OrderBy(q => q.OrderIndex)
            .Select(ToQuestionResponse)
            .ToList();

        var ratingCount = deck.Ratings?.Count ?? 0;
        var averageRating = ratingCount > 0
            ? Math.Round(deck.Ratings!.Average(r => (double)r.Stars), 2)
            : 0.0;

        return new DeckDetailResponse(
            deck.Id,
            deck.OwnerId,
            ownerDisplayNameOverride ?? deck.Owner?.DisplayName ?? string.Empty,
            deck.Title,
            deck.Description,
            deck.SourceType,
            deck.IsPublic,
            deck.ShareSlug,
            questions.Count,
            averageRating,
            ratingCount,
            deck.CreatedAt,
            questions);
    }

    public static string SerializeOptions(IEnumerable<string> options)
        => JsonSerializer.Serialize(options.Select(o => o.Trim()).ToList());

    public static IReadOnlyList<string> DeserializeOptions(string optionsJson)
    {
        try
        {
            return JsonSerializer.Deserialize<List<string>>(optionsJson) ?? [];
        }
        catch
        {
            return [];
        }
    }
}
