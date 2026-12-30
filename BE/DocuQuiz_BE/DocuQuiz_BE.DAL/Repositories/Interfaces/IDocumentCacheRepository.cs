using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface IDocumentCacheRepository : IGenericRepository<DocumentCache>
{
    Task<DocumentCache?> GetByHashAsync(string fileHashSha256, CancellationToken cancellationToken = default);
    Task<DocumentCache?> GetByHashTrackedAsync(string fileHashSha256, CancellationToken cancellationToken = default);
}
