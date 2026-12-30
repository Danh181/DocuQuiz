using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class HealthRepository : IHealthRepository
{
    private readonly AppDbContext _context;

    public HealthRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<bool> CanConnectAsync(CancellationToken cancellationToken = default)
        => _context.Database.CanConnectAsync(cancellationToken);
}
