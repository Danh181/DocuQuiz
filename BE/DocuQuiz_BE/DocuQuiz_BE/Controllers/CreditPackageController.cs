using DocuQuiz_BE.BLL.DTOs.Payments;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/credit-packages")]
[Produces("application/json")]
public class CreditPackageController : ControllerBase
{
    private readonly ICreditPackageService _creditPackageService;

    public CreditPackageController(ICreditPackageService creditPackageService)
    {
        _creditPackageService = creditPackageService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<CreditPackageResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CreditPackageResponse>>>> GetActivePackages(
        CancellationToken cancellationToken)
    {
        var packages = await _creditPackageService.GetActivePackagesAsync(cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<CreditPackageResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách gói Credit đang mở bán thành công.",
            packages));
    }

    [HttpGet("admin")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<CreditPackageResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CreditPackageResponse>>>> GetAllForAdmin(
        [FromQuery] bool? isActive,
        CancellationToken cancellationToken)
    {
        var packages = await _creditPackageService.GetAllPackagesForAdminAsync(isActive, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<CreditPackageResponse>>(
            StatusCodes.Status200OK,
            "Lấy toàn bộ danh sách gói Credit thành công.",
            packages));
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<CreditPackageResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<CreditPackageResponse>>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var pkg = await _creditPackageService.GetPackageByIdAsync(id, cancellationToken);
        return Ok(new ApiResponse<CreditPackageResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết gói Credit thành công.",
            pkg));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> CreatePackage(
        [FromBody] CreateCreditPackageRequest request,
        CancellationToken cancellationToken)
    {
        await _creditPackageService.CreatePackageAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Tạo gói Credit thành công."));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdatePackage(
        Guid id,
        [FromBody] UpdateCreditPackageRequest request,
        CancellationToken cancellationToken)
    {
        await _creditPackageService.UpdatePackageAsync(id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật gói Credit thành công."));
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateStatus(
        Guid id,
        [FromBody] UpdateCreditPackageStatusRequest request,
        CancellationToken cancellationToken)
    {
        await _creditPackageService.UpdatePackageStatusAsync(id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật trạng thái gói Credit thành công."));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> SoftDeletePackage(
        Guid id,
        CancellationToken cancellationToken)
    {
        await _creditPackageService.SoftDeletePackageAsync(id, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Tắt (xóa mềm) gói Credit thành công."));
    }
}
