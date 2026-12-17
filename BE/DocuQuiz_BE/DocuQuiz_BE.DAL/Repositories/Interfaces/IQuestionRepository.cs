using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface IQuestionRepository : IGenericRepository<Question>
{
    Task<IReadOnlyList<Question>> GetByDeckIdOrderedAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task<List<Question>> GetByDeckIdTrackedAsync(Guid deckId, CancellationToken cancellationToken = default);
    Task<Question?> GetByIdAndDeckIdAsync(Guid questionId, Guid deckId, CancellationToken cancellationToken = default);
    Task<int> GetMaxOrderIndexAsync(Guid deckId, CancellationToken cancellationToken = default);
}
