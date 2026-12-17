using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class QuestionRepository : GenericRepository<Question>, IQuestionRepository
{
    public QuestionRepository(AppDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<Question>> GetByDeckIdOrderedAsync(Guid deckId, CancellationToken cancellationToken = default)
        => await DbSet.AsNoTracking()
            .Where(q => q.DeckId == deckId)
            .OrderBy(q => q.OrderIndex)
            .ToListAsync(cancellationToken);

    public Task<List<Question>> GetByDeckIdTrackedAsync(Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.Where(q => q.DeckId == deckId)
            .OrderBy(q => q.OrderIndex)
            .ToListAsync(cancellationToken);

    public Task<Question?> GetByIdAndDeckIdAsync(Guid questionId, Guid deckId, CancellationToken cancellationToken = default)
        => DbSet.FirstOrDefaultAsync(q => q.Id == questionId && q.DeckId == deckId, cancellationToken);

    public async Task<int> GetMaxOrderIndexAsync(Guid deckId, CancellationToken cancellationToken = default)
    {
        var max = await DbSet
            .Where(q => q.DeckId == deckId)
            .Select(q => (int?)q.OrderIndex)
            .MaxAsync(cancellationToken);

        return max ?? -1;
    }
}
