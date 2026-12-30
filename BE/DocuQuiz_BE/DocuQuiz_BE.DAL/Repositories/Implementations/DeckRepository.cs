using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class DeckRepository : GenericRepository<Deck>, IDeckRepository
{
    public DeckRepository(AppDbContext context) : base(context)
    {
    }

    public Task<Deck?> GetByIdWithDetailsAsync(Guid id, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Include(d => d.Owner)
            .Include(d => d.Questions.OrderBy(q => q.OrderIndex))
            .Include(d => d.Ratings)
            .FirstOrDefaultAsync(d => d.Id == id, cancellationToken);

    public Task<Deck?> GetByShareSlugWithDetailsAsync(string shareSlug, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Include(d => d.Owner)
            .Include(d => d.Questions.OrderBy(q => q.OrderIndex))
            .Include(d => d.Ratings)
            .FirstOrDefaultAsync(d => d.ShareSlug == shareSlug, cancellationToken);

    public Task<bool> ShareSlugExistsAsync(string shareSlug, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(d => d.ShareSlug == shareSlug, cancellationToken);

    public async Task<(IReadOnlyList<DeckSummaryProjection> Items, int TotalCount)> GetPagedByOwnerAsync(
        Guid ownerId,
        string? search,
        DeckSourceType? sourceType,
        bool? isPublic,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking().Where(d => d.OwnerId == ownerId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLikePattern(search.Trim())}%";
            query = query.Where(d =>
                EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.Title), PostgresDbFunctions.Unaccent(pattern), "\\") ||
                (d.Description != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.Description), PostgresDbFunctions.Unaccent(pattern), "\\")) ||
                (d.SourceDocumentName != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.SourceDocumentName), PostgresDbFunctions.Unaccent(pattern), "\\")));
        }

        if (sourceType.HasValue)
        {
            query = query.Where(d => d.SourceType == sourceType.Value);
        }

        if (isPublic.HasValue)
        {
            query = query.Where(d => d.IsPublic == isPublic.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(d => d.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => new DeckSummaryProjection(
                d,
                d.Owner.DisplayName,
                d.Questions.Count,
                d.Ratings.Any() ? Math.Round(d.Ratings.Average(r => (double)r.Stars), 2) : 0.0,
                d.Ratings.Count))
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<(IReadOnlyList<DeckSummaryProjection> Items, int TotalCount)> GetPagedPublicAsync(
        string? search,
        DeckSourceType? sourceType,
        string sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = DbSet.AsNoTracking()
            .Where(d => d.IsPublic && d.Owner.Status == UserStatus.Active && d.Questions.Any());

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLikePattern(search.Trim())}%";
            query = query.Where(d =>
                EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.Title), PostgresDbFunctions.Unaccent(pattern), "\\") ||
                (d.Description != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.Description), PostgresDbFunctions.Unaccent(pattern), "\\")) ||
                (d.SourceDocumentName != null && EF.Functions.ILike(PostgresDbFunctions.Unaccent(d.SourceDocumentName), PostgresDbFunctions.Unaccent(pattern), "\\")));
        }

        if (sourceType.HasValue)
        {
            query = query.Where(d => d.SourceType == sourceType.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var ordered = sortBy.ToLowerInvariant() switch
        {
            "oldest" => query.OrderBy(d => d.CreatedAt),
            "mostquestions" => query.OrderByDescending(d => d.Questions.Count).ThenByDescending(d => d.CreatedAt),
            "toprated" => query
                .OrderByDescending(d => d.Ratings.Any() ? d.Ratings.Average(r => (double)r.Stars) : 0.0)
                .ThenByDescending(d => d.Ratings.Count)
                .ThenByDescending(d => d.CreatedAt),
            _ => query.OrderByDescending(d => d.CreatedAt)
        };

        var items = await ordered
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => new DeckSummaryProjection(
                d,
                d.Owner.DisplayName,
                d.Questions.Count,
                d.Ratings.Any() ? Math.Round(d.Ratings.Average(r => (double)r.Stars), 2) : 0.0,
                d.Ratings.Count))
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    private static string EscapeLikePattern(string input)
        => input.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
