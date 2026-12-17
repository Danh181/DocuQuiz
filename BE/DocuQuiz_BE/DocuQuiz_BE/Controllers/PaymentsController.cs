using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Payments;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class PaymentsController : ControllerBase
{
    private readonly IPaymentService _paymentService;

    public PaymentsController(IPaymentService paymentService)
    {
        _paymentService = paymentService;
    }

    [HttpGet("packages")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<CreditPackageResponse>>), StatusCodes.Status200OK)]
    public ActionResult<ApiResponse<IReadOnlyList<CreditPackageResponse>>> GetPackages()
        => Ok(new ApiResponse<IReadOnlyList<CreditPackageResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách gói Credit thành công.",
            _paymentService.GetPackages()));

    [HttpPost("orders")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentOrderResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<PaymentOrderResponse>>> CreateOrder(
        [FromBody] CreatePaymentOrderRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var created = await _paymentService.CreateOrderAsync(userId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse<PaymentOrderResponse>(
            StatusCodes.Status201Created,
            "Tạo đơn thanh toán thành công.",
            created));
    }

    [HttpGet("orders")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<PaymentOrderResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<PaymentOrderResponse>>>> GetMyOrders(
        [FromQuery] PaymentOrderQueryRequest query,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var orders = await _paymentService.GetMyOrdersAsync(userId, query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<PaymentOrderResponse>>(
            StatusCodes.Status200OK,
            "Lấy lịch sử đơn thanh toán thành công.",
            orders));
    }

    [HttpGet("orders/{orderCode}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentOrderResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentOrderResponse>>> GetMyOrderByCode(
        string orderCode,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var order = await _paymentService.GetMyOrderByCodeAsync(userId, orderCode, cancellationToken);
        return Ok(new ApiResponse<PaymentOrderResponse>(
            StatusCodes.Status200OK,
            "Lấy chi tiết đơn thanh toán thành công.",
            order));
    }

    [HttpPost("sepay-webhook")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> SePayWebhook(
        [FromBody] SePayWebhookRequest request,
        CancellationToken cancellationToken)
    {
        var authHeader = Request.Headers.Authorization.ToString();
        var result = await _paymentService.ProcessSePayWebhookAsync(authHeader, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            result.Message));
    }
}
