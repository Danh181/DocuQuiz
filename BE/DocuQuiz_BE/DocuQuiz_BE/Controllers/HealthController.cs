using DocuQuiz_BE.BLL.DTOs.Health;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class HealthController : ControllerBase
{
    private readonly IHealthService _healthService;

    public HealthController(IHealthService healthService)
    {
        _healthService = healthService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<HealthCheckResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<HealthCheckResponse>>> Get(CancellationToken cancellationToken)
    {
        var (isHealthy, response) = await _healthService.CheckHealthAsync(cancellationToken);
        if (isHealthy)
        {
            return Ok(new ApiResponse<HealthCheckResponse>(
                StatusCodes.Status200OK,
                "Hệ thống hoạt động bình thường.",
                response));
        }

        return StatusCode(StatusCodes.Status503ServiceUnavailable, new ApiResponse<HealthCheckResponse>(
            StatusCodes.Status503ServiceUnavailable,
            "Không thể kết nối đến cơ sở dữ liệu.",
            response));
    }
}
