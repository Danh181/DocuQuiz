using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class DeckBookmarkRepository : GenericRepository<DeckBookmark>, IDeckBookmarkRepository
{
    public DeckBookmarkRepository(AppDbContext context) : base(context)
    {
    }

    public Task<DeckBookmark?> GetAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.FirstOrDefaultAsync(b => b.UserId == userId && b.DeckId == deckId, cancellationToken);

    public Task<bool> ExistsAsync(Guid userId, Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(b => b.UserId == userId && b.DeckId == deckId, cancellationToken);

    public async Task<HashSet<Guid>> GetBookmarkedDeckIdsAsync(
        Guid userId,
        IEnumerable<Guid> deckIds,
        CancellationToken cancellationToken = default)
    {
        var ids = deckIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return [];
        }

        var matched = await DbSet.AsNoTracking()
            .Where(b => b.UserId == userId && ids.Contains(b.DeckId))
            .Select(b => b.DeckId)
            .ToListAsync(cancellationToken);

        return matched.ToHashSet();
    }

    public async Task<(IReadOnlyList<BookmarkedDeckProjection> Items, int TotalCount)> GetPagedByUserAsync(
        Guid userId,
        string? search,
        DeckSourceType? sourceType,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking()
            .Where(b => b.UserId == userId &&
                        (b.Deck.OwnerId == userId ||
                         (b.Deck.IsPublic && b.Deck.Owner.Status == UserStatus.Active)));

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLikePattern(search.Trim())}%";
            query = query.Where(b =>
                EF.Functions.ILike(PostgresDbFunctions.Unaccent(b.Deck.Title), PostgresDbFunctions.Unaccent(pattern), "\\") ||
                (b.Deck.Description != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(b.Deck.Description), PostgresDbFunctions.Unaccent(pattern), "\\")) ||
                (b.Deck.SourceDocumentName != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(b.Deck.SourceDocumentName), PostgresDbFunctions.Unaccent(pattern), "\\")));
        }

        if (sourceType.HasValue)
        {
            query = query.Where(b => b.Deck.SourceType == sourceType.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(b => b.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BookmarkedDeckProjection(
                b.Deck,
                b.Deck.Owner.DisplayName,
                b.Deck.Questions.Count,
                b.Deck.Ratings.Any() ? Math.Round(b.Deck.Ratings.Average(r => (double)r.Stars), 2) : 0.0,
                b.Deck.Ratings.Count,
                b.CreatedAt))
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    private static string EscapeLikePattern(string input)
        => input.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
