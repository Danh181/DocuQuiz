using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class EmailOtpRepository : GenericRepository<EmailOtp>, IEmailOtpRepository
{
    public EmailOtpRepository(AppDbContext context) : base(context)
    {
    }

    public Task<EmailOtp?> GetLatestActiveAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        CancellationToken cancellationToken = default)
        => DbSet.Where(o => o.Email == normalizedEmail && o.Purpose == purpose && o.ConsumedAtUtc == null)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<EmailOtp?> GetLatestCreatedAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        CancellationToken cancellationToken = default)
        => DbSet.AsNoTracking()
            .Where(o => o.Email == normalizedEmail && o.Purpose == purpose)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<List<EmailOtp>> GetAllActiveAsync(
        string normalizedEmail,
        EmailOtpPurpose purpose,
        CancellationToken cancellationToken = default)
        => DbSet.Where(o => o.Email == normalizedEmail && o.Purpose == purpose && o.ConsumedAtUtc == null)
            .ToListAsync(cancellationToken);
}
