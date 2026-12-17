using DocuQuiz_BE.BLL.DTOs.Health;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class HealthService : IHealthService
{
    private readonly IHealthRepository _healthRepository;
    private readonly bool _isDatabaseConfigured;

    public HealthService(IHealthRepository healthRepository, bool isDatabaseConfigured)
    {
        _healthRepository = healthRepository;
        _isDatabaseConfigured = isDatabaseConfigured;
    }

    public async Task<(bool IsHealthy, HealthCheckResponse Response)> CheckHealthAsync(CancellationToken cancellationToken = default)
    {
        if (!_isDatabaseConfigured)
        {
            return (false, new HealthCheckResponse(
                Status: "degraded",
                Database: "not_configured",
                TimestampUtc: DateTime.UtcNow));
        }

        try
        {
            var canConnect = await _healthRepository.CanConnectAsync(cancellationToken);
            if (canConnect)
            {
                return (true, new HealthCheckResponse(
                    Status: "ok",
                    Database: "connected",
                    TimestampUtc: DateTime.UtcNow));
            }

            return (false, new HealthCheckResponse(
                Status: "degraded",
                Database: "disconnected",
                TimestampUtc: DateTime.UtcNow));
        }
        catch
        {
            return (false, new HealthCheckResponse(
                Status: "degraded",
                Database: "error",
                TimestampUtc: DateTime.UtcNow));
        }
    }
}
