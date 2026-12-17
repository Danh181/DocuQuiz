using DocuQuiz_BE.Data;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly AppDbContext _dbContext;
    private readonly IConfiguration _configuration;

    public HealthController(AppDbContext dbContext, IConfiguration configuration)
    {
        _dbContext = dbContext;
        _configuration = configuration;
    }

    [HttpGet]
    [ProducesResponseType(typeof(HealthCheckResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(HealthCheckResponse), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<HealthCheckResponse>> Get(CancellationToken cancellationToken)
    {
        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new HealthCheckResponse(
                Status: "degraded",
                Database: "not_configured",
                TimestampUtc: DateTime.UtcNow));
        }

        try
        {
            var canConnect = await _dbContext.Database.CanConnectAsync(cancellationToken);
            if (canConnect)
            {
                return Ok(new HealthCheckResponse(
                    Status: "ok",
                    Database: "connected",
                    TimestampUtc: DateTime.UtcNow));
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable, new HealthCheckResponse(
                Status: "degraded",
                Database: "disconnected",
                TimestampUtc: DateTime.UtcNow));
        }
        catch
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new HealthCheckResponse(
                Status: "degraded",
                Database: "error",
                TimestampUtc: DateTime.UtcNow));
        }
    }
}

public sealed record HealthCheckResponse(
    string Status,
    string Database,
    DateTime TimestampUtc);
