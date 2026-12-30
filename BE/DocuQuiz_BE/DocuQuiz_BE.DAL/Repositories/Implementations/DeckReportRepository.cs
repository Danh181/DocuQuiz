using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class DeckReportRepository : GenericRepository<DeckReport>, IDeckReportRepository
{
    public DeckReportRepository(AppDbContext context) : base(context)
    {
    }

    public Task<bool> HasUserReportedDeckAsync(Guid deckId, Guid reporterId, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(r => r.DeckId == deckId && r.ReporterId == reporterId, cancellationToken);

    public Task<int> CountPendingByDeckIdAsync(Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.CountAsync(r => r.DeckId == deckId && r.Status == DeckReportStatus.Pending, cancellationToken);

    public Task<List<DeckReport>> GetPendingByDeckIdTrackedAsync(Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.Where(r => r.DeckId == deckId && r.Status == DeckReportStatus.Pending)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<DeckReport>> GetByDeckIdWithReporterAsync(Guid deckId, CancellationToken cancellationToken = default)
        => await DbSet.AsNoTracking()
            .Include(r => r.Reporter)
            .Include(r => r.ReviewedByAdmin)
            .Where(r => r.DeckId == deckId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<(IReadOnlyList<ReportedDeckProjection> Items, int TotalCount)> GetPagedReportedDecksAsync(
        DeckReportStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var baseQuery = DbSet.AsNoTracking().AsQueryable();
        if (status.HasValue)
        {
            baseQuery = baseQuery.Where(r => r.Status == status.Value);
        }

        var groupedByDeck = baseQuery
            .GroupBy(r => r.DeckId)
            .Select(g => new
            {
                DeckId = g.Key,
                ReportCount = g.Count(),
                LatestReportedAt = g.Max(x => x.CreatedAt)
            });

        var totalCount = await groupedByDeck.CountAsync(cancellationToken);
        if (totalCount == 0)
        {
            return ([], 0);
        }

        var pageStats = await groupedByDeck
            .OrderByDescending(x => x.ReportCount)
            .ThenByDescending(x => x.LatestReportedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var deckIds = pageStats.Select(x => x.DeckId).ToList();
        var decks = await Context.Decks
            .AsNoTracking()
            .Where(d => deckIds.Contains(d.Id))
            .Select(d => new
            {
                d.Id,
                d.Title,
                d.ShareSlug,
                d.IsPublic,
                d.OwnerId,
                OwnerEmail = d.Owner.Email,
                OwnerDisplayName = d.Owner.DisplayName,
                OwnerStatus = d.Owner.Status
            })
            .ToDictionaryAsync(d => d.Id, cancellationToken);

        var items = new List<ReportedDeckProjection>(pageStats.Count);
        foreach (var stat in pageStats)
        {
            if (decks.TryGetValue(stat.DeckId, out var deck))
            {
                items.Add(new ReportedDeckProjection(
                    deck.Id,
                    deck.Title,
                    deck.ShareSlug,
                    deck.IsPublic,
                    deck.OwnerId,
                    deck.OwnerEmail,
                    deck.OwnerDisplayName,
                    deck.OwnerStatus,
                    stat.ReportCount,
                    stat.LatestReportedAt));
            }
        }

        return (items, totalCount);
    }
}
