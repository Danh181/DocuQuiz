using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class DocumentCacheRepository : GenericRepository<DocumentCache>, IDocumentCacheRepository
{
    public DocumentCacheRepository(AppDbContext context) : base(context)
    {
    }

    public Task<DocumentCache?> GetByHashAsync(string fileHashSha256, CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking().FirstOrDefaultAsync(c => c.FileHashSha256 == fileHashSha256, cancellationToken);

    public Task<DocumentCache?> GetByHashTrackedAsync(string fileHashSha256, CancellationToken cancellationToken = default)
        => DbSet.FirstOrDefaultAsync(c => c.FileHashSha256 == fileHashSha256, cancellationToken);
}
