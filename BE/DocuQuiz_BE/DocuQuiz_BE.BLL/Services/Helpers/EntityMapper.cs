using System.Text.Json;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.BLL.DTOs.Bookmarks;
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
            !string.IsNullOrWhiteSpace(user.PasswordHash),
            !string.IsNullOrWhiteSpace(user.GoogleId),
            ToQuotaResponse(user),
            user.CreatedAt);

    public static QuestionResponse ToQuestionResponse(Question question, string? sourceDocumentName = null)
    {
        var options = DeserializeOptions(question.OptionsJson);
        var correctIndices = DeserializeCorrectIndices(question.CorrectOptionIndicesJson, question.CorrectOptionIndex, options.Count);
        var primaryIndex = correctIndices.Count > 0 ? correctIndices[0] : question.CorrectOptionIndex;

        return new QuestionResponse(
            question.Id,
            question.DeckId,
            question.Content,
            options,
            primaryIndex,
            correctIndices,
            correctIndices.Count > 1,
            question.Explanation,
            question.SourceReference,
            BuildFullSourceCitation(sourceDocumentName, question.SourceReference),
            question.OrderIndex);
    }

    public static string? BuildFullSourceCitation(string? sourceDocumentName, string? sourceReference)
    {
        var doc = string.IsNullOrWhiteSpace(sourceDocumentName) ? null : sourceDocumentName.Trim();
        var reference = string.IsNullOrWhiteSpace(sourceReference) ? null : sourceReference.Trim();

        if (doc is not null && reference is not null)
        {
            return reference.Contains(doc, StringComparison.OrdinalIgnoreCase)
                ? reference
                : $"{doc} — {reference}";
        }

        return reference ?? doc;
    }

    public static DeckSummaryResponse ToDeckSummary(DeckSummaryProjection projection, bool isBookmarked = false)
        => new(
            projection.Deck.Id,
            projection.Deck.OwnerId,
            projection.OwnerDisplayName,
            projection.Deck.Title,
            projection.Deck.Description,
            projection.Deck.SourceDocumentName,
            projection.Deck.SourceType,
            projection.Deck.IsPublic,
            projection.Deck.ShareSlug,
            projection.QuestionCount,
            projection.AverageRating,
            projection.RatingCount,
            projection.Deck.CreatedAt,
            isBookmarked);

    public static BookmarkedDeckResponse ToBookmarkedDeck(BookmarkedDeckProjection projection)
        => new(
            projection.Deck.Id,
            projection.Deck.OwnerId,
            projection.OwnerDisplayName,
            projection.Deck.Title,
            projection.Deck.Description,
            projection.Deck.SourceDocumentName,
            projection.Deck.SourceType,
            projection.Deck.IsPublic,
            projection.Deck.ShareSlug,
            projection.QuestionCount,
            projection.AverageRating,
            projection.RatingCount,
            projection.Deck.CreatedAt,
            projection.BookmarkedAt,
            IsBookmarked: true);

    public static DeckDetailResponse ToDeckDetail(Deck deck, string? ownerDisplayNameOverride = null, bool isBookmarked = false)
    {
        var questions = deck.Questions
            .OrderBy(q => q.OrderIndex)
            .Select(q => ToQuestionResponse(q, deck.SourceDocumentName))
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
            deck.SourceDocumentName,
            deck.SourceType,
            deck.IsPublic,
            deck.ShareSlug,
            questions.Count,
            averageRating,
            ratingCount,
            deck.CreatedAt,
            questions,
            isBookmarked);
    }

    public static string SerializeOptions(IEnumerable<string> options)
        => JsonSerializer.Serialize(options.Select(o => o.Trim()).ToList());

    public static string SerializeCorrectIndices(IEnumerable<int> indices)
        => JsonSerializer.Serialize(indices.Distinct().OrderBy(i => i).ToList());

    public static IReadOnlyList<int> DeserializeCorrectIndices(string? indicesJson, int fallbackIndex, int optionsCount)
    {
        if (!string.IsNullOrWhiteSpace(indicesJson))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<List<int>>(indicesJson);
                if (parsed is { Count: > 0 })
                {
                    var valid = parsed
                        .Where(i => i >= 0 && (optionsCount == 0 || i < optionsCount))
                        .Distinct()
                        .OrderBy(i => i)
                        .ToList();

                    if (valid.Count > 0)
                    {
                        return valid;
                    }
                }
            }
            catch
            {
                // Fall back to legacy single CorrectOptionIndex
            }
        }

        return fallbackIndex >= 0 ? [fallbackIndex] : [];
    }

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
