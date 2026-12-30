using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface IEmailOtpRepository : IGenericRepository<EmailOtp>
{
    Task<EmailOtp?> GetLatestActiveAsync(string normalizedEmail, EmailOtpPurpose purpose, CancellationToken cancellationToken = default);
    Task<EmailOtp?> GetLatestCreatedAsync(string normalizedEmail, EmailOtpPurpose purpose, CancellationToken cancellationToken = default);
    Task<List<EmailOtp>> GetAllActiveAsync(string normalizedEmail, EmailOtpPurpose purpose, CancellationToken cancellationToken = default);
}
