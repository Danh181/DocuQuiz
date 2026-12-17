using DocuQuiz_BE.BLL.DTOs.Admin;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = "Admin")]
[Produces("application/json")]
public class AdminDashboardController : ControllerBase
{
    private readonly IAdminDashboardService _dashboardService;

    public AdminDashboardController(IAdminDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<AdminDashboardSummaryResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<AdminDashboardSummaryResponse>>> GetSummary(
        CancellationToken cancellationToken)
    {
        var summary = await _dashboardService.GetSummaryAsync(cancellationToken);
        return Ok(new ApiResponse<AdminDashboardSummaryResponse>(
            StatusCodes.Status200OK,
            "Lấy thống kê tổng quan hệ thống thành công.",
            summary));
    }
}
