using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class DeckRatingRepository : GenericRepository<DeckRating>, IDeckRatingRepository
{
    public DeckRatingRepository(AppDbContext context) : base(context)
    {
    }

    public Task<bool> HasUserRatedDeckAsync(Guid deckId, Guid userId, CancellationToken cancellationToken = default)
        => DbSet.AnyAsync(r => r.DeckId == deckId && r.UserId == userId, cancellationToken);

    public Task<int?> GetUserRatingAsync(Guid deckId, Guid userId, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Where(r => r.DeckId == deckId && r.UserId == userId)
            .Select(r => (int?)r.Stars)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<DeckRatingStats> GetStatsByDeckIdAsync(Guid deckId, CancellationToken cancellationToken = default)
    {
        var stats = await DbSet.AsNoTracking()
            .Where(r => r.DeckId == deckId)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                Avg = g.Average(x => (double)x.Stars)
            })
            .FirstOrDefaultAsync(cancellationToken);

        return stats is null
            ? new DeckRatingStats(0.0, 0)
            : new DeckRatingStats(Math.Round(stats.Avg, 2), stats.Count);
    }
}
