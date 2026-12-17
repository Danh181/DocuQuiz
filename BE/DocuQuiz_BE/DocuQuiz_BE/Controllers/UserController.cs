using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Users;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin")]
[Produces("application/json")]
public class UserController : ControllerBase
{
    private readonly IUserService _userService;

    public UserController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<AdminUserSummaryResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<AdminUserSummaryResponse>>>> GetUsers(
        [FromQuery] AdminUserQueryRequest query,
        CancellationToken cancellationToken)
    {
        var result = await _userService.GetUsersAsync(query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<AdminUserSummaryResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách người dùng thành công.",
            result));
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<AdminUserDetailResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<AdminUserDetailResponse>>> GetUserById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var user = await _userService.GetUserByIdAsync(id, cancellationToken);
        return Ok(new ApiResponse<AdminUserDetailResponse>(
            StatusCodes.Status200OK,
            "Lấy thông tin chi tiết người dùng thành công.",
            user));
    }

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> CreateUser(
        [FromBody] AdminCreateUserRequest request,
        CancellationToken cancellationToken)
    {
        await _userService.CreateUserAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Tạo tài khoản thành công."));
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateUser(
        Guid id,
        [FromBody] AdminUpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        var currentAdminId = User.GetRequiredUserId();
        await _userService.UpdateUserAsync(currentAdminId, id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật thông tin người dùng thành công."));
    }

    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateUserStatus(
        Guid id,
        [FromBody] AdminUpdateUserStatusRequest request,
        CancellationToken cancellationToken)
    {
        var currentAdminId = User.GetRequiredUserId();
        await _userService.UpdateUserStatusAsync(currentAdminId, id, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật trạng thái tài khoản thành công."));
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> SoftDeleteUser(
        Guid id,
        CancellationToken cancellationToken)
    {
        var currentAdminId = User.GetRequiredUserId();
        await _userService.SoftDeleteUserAsync(currentAdminId, id, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Xóa mềm tài khoản thành công."));
    }
}
