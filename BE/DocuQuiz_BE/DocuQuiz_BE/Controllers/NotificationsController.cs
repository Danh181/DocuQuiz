using DocuQuiz_BE.BLL.DTOs.Notifications;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
[Produces("application/json")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _notificationService;

    public NotificationsController(INotificationService notificationService)
    {
        _notificationService = notificationService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<NotificationListResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<NotificationListResponse>>> GetMyNotifications(
        [FromQuery] NotificationQueryRequest query,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var result = await _notificationService.GetMyNotificationsAsync(userId, query, cancellationToken);
        return Ok(new ApiResponse<NotificationListResponse>(
            StatusCodes.Status200OK,
            "Lấy danh sách thông báo thành công.",
            result));
    }

    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(ApiResponse<UnreadNotificationCountResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<UnreadNotificationCountResponse>>> GetUnreadCount(
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var result = await _notificationService.GetUnreadCountAsync(userId, cancellationToken);
        return Ok(new ApiResponse<UnreadNotificationCountResponse>(
            StatusCodes.Status200OK,
            "Lấy số lượng thông báo chưa đọc thành công.",
            result));
    }

    [HttpPatch("{id:guid}/read")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> MarkAsRead(
        Guid id,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _notificationService.MarkAsReadAsync(userId, id, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đã đánh dấu đã đọc thông báo."));
    }

    [HttpPatch("read-all")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> MarkAllAsRead(CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _notificationService.MarkAllAsReadAsync(userId, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đã đánh dấu tất cả thông báo là đã đọc."));
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> DeleteNotification(
        Guid id,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _notificationService.DeleteNotificationAsync(userId, id, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Xóa thông báo thành công."));
    }
}
