using DocuQuiz_BE.BLL.DTOs.Health;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IHealthService
{
    Task<(bool IsHealthy, HealthCheckResponse Response)> CheckHealthAsync(CancellationToken cancellationToken = default);
}
