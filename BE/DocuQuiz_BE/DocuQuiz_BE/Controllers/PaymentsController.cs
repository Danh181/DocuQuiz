using System.Net.Sockets;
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
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CreditPackageResponse>>>> GetPackages(
        CancellationToken cancellationToken)
    {
        var packages = await _paymentService.GetPackagesAsync(cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<CreditPackageResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách gói Credit thành công.",
            packages));
    }

    [HttpPost("orders")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentOrderResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<PaymentOrderResponse>>> CreateOrder(
        [FromBody] CreatePaymentOrderRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var clientIp = GetClientIpv4();
        var created = await _paymentService.CreateOrderAsync(userId, request, clientIp, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse<PaymentOrderResponse>(
            StatusCodes.Status201Created,
            "Tạo đơn thanh toán VNPay thành công.",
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

    [HttpGet("vnpay-return")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<VnPayPaymentResultResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<VnPayPaymentResultResponse>>> VnPayReturn(
        CancellationToken cancellationToken)
    {
        var queryParams = ExtractQueryDictionary();
        var result = await _paymentService.ProcessVnPayReturnAsync(queryParams, cancellationToken);
        return Ok(new ApiResponse<VnPayPaymentResultResponse>(
            StatusCodes.Status200OK,
            result.Message,
            result));
    }

    [HttpGet("vnpay-ipn")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(VnPayIpnResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<VnPayIpnResponse>> VnPayIpn(CancellationToken cancellationToken)
    {
        var queryParams = ExtractQueryDictionary();
        var result = await _paymentService.ProcessVnPayIpnAsync(queryParams, cancellationToken);
        return Ok(result);
    }

    [HttpGet("admin/orders")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<AdminPaymentOrderResponse>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResult<AdminPaymentOrderResponse>>>> GetAllOrdersForAdmin(
        [FromQuery] AdminPaymentOrderQueryRequest query,
        CancellationToken cancellationToken)
    {
        var orders = await _paymentService.GetAllOrdersForAdminAsync(query, cancellationToken);
        return Ok(new ApiResponse<PagedResult<AdminPaymentOrderResponse>>(
            StatusCodes.Status200OK,
            "Lấy danh sách đơn thanh toán hệ thống thành công.",
            orders));
    }

    [HttpPost("admin/orders/{orderCode}/confirm")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ConfirmOrderManually(
        string orderCode,
        CancellationToken cancellationToken)
    {
        await _paymentService.ConfirmOrderManuallyAsync(orderCode, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            $"Đã đối soát xác nhận thanh toán và cộng Credit cho đơn hàng '{orderCode.Trim().ToUpperInvariant()}'."));
    }

    private Dictionary<string, string> ExtractQueryDictionary()
    {
        var dict = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var (key, value) in Request.Query)
        {
            dict[key] = value.ToString();
        }
        return dict;
    }

    private string GetClientIpv4()
    {
        var forwardedFor = Request.Headers["X-Forwarded-For"].FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(forwardedFor))
        {
            var firstIp = forwardedFor.Split(',')[0].Trim();
            if (!string.IsNullOrWhiteSpace(firstIp))
            {
                return firstIp;
            }
        }

        var remoteIp = HttpContext.Connection.RemoteIpAddress;
        if (remoteIp is null)
        {
            return "127.0.0.1";
        }

        if (remoteIp.AddressFamily == AddressFamily.InterNetworkV6)
        {
            remoteIp = remoteIp.IsIPv4MappedToIPv6
                ? remoteIp.MapToIPv4()
                : null;
        }

        return remoteIp?.ToString() ?? "127.0.0.1";
    }
}
