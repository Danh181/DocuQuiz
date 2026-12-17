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

        var grouped = baseQuery
            .GroupBy(r => new
            {
                r.DeckId,
                DeckTitle = r.Deck.Title,
                r.Deck.ShareSlug,
                r.Deck.IsPublic,
                r.Deck.OwnerId,
                OwnerEmail = r.Deck.Owner.Email,
                OwnerDisplayName = r.Deck.Owner.DisplayName,
                OwnerStatus = r.Deck.Owner.Status
            })
            .Select(g => new ReportedDeckProjection(
                g.Key.DeckId,
                g.Key.DeckTitle,
                g.Key.ShareSlug,
                g.Key.IsPublic,
                g.Key.OwnerId,
                g.Key.OwnerEmail,
                g.Key.OwnerDisplayName,
                g.Key.OwnerStatus,
                g.Count(),
                g.Max(x => x.CreatedAt)));

        var totalCount = await grouped.CountAsync(cancellationToken);

        var items = await grouped
            .OrderByDescending(x => x.ReportCount)
            .ThenByDescending(x => x.LatestReportedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }
}
