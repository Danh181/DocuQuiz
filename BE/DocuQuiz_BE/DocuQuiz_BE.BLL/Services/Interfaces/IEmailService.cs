using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IEmailService
{
    Task SendOtpEmailAsync(
        string toEmail,
        string otpCode,
        EmailOtpPurpose purpose,
        int expireMinutes,
        CancellationToken cancellationToken = default);
}
