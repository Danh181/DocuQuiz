using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Payments;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.Extensions.Options;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class PaymentService : IPaymentService
{
    public const int OrderExpiryMinutes = 15;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    private readonly IPaymentOrderRepository _paymentOrderRepository;
    private readonly ICreditPackageRepository _creditPackageRepository;
    private readonly IUserRepository _userRepository;
    private readonly INotificationRepository _notificationRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly VnPayOptions _vnPayOptions;

    public PaymentService(
        IPaymentOrderRepository paymentOrderRepository,
        ICreditPackageRepository creditPackageRepository,
        IUserRepository userRepository,
        INotificationRepository notificationRepository,
        IUnitOfWork unitOfWork,
        IOptions<VnPayOptions> vnPayOptions)
    {
        _paymentOrderRepository = paymentOrderRepository;
        _creditPackageRepository = creditPackageRepository;
        _userRepository = userRepository;
        _notificationRepository = notificationRepository;
        _unitOfWork = unitOfWork;
        _vnPayOptions = vnPayOptions.Value;
    }

    public async Task<IReadOnlyList<CreditPackageResponse>> GetPackagesAsync(CancellationToken cancellationToken = default)
    {
        var items = await _creditPackageRepository.GetActiveOrderedAsync(cancellationToken);
        return items.Select(p => new CreditPackageResponse(
            p.Id,
            p.Code,
            p.Name,
            p.Credits,
            p.AmountVnd,
            p.Description,
            p.IsActive,
            p.DisplayOrder,
            p.CreatedAt)).ToList();
    }

    public async Task<PaymentOrderResponse> CreateOrderAsync(
        Guid userId,
        CreatePaymentOrderRequest request,
        string clientIp,
        CancellationToken cancellationToken = default)
    {
        EnsureVnPayConfigured();

        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        var packageCode = request.PackageCode.Trim().ToUpperInvariant();
        var selectedPackage = await _creditPackageRepository.GetByCodeAsync(packageCode, cancellationToken);
        if (selectedPackage is null || !selectedPackage.IsActive)
        {
            throw new BadRequestException($"Gói Credit '{request.PackageCode}' không tồn tại hoặc hiện đã ngừng bán.");
        }

        var orderCode = await GenerateUniqueOrderCodeAsync(cancellationToken);
        var nowUtc = DateTime.UtcNow;

        var order = new PaymentOrder
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OrderCode = orderCode,
            AmountVnd = selectedPackage.AmountVnd,
            CreditsAdded = selectedPackage.Credits,
            Status = PaymentOrderStatus.Pending,
            CreatedAt = nowUtc
        };

        await _paymentOrderRepository.AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var paymentUrl = CreateVnPayPaymentUrl(order, clientIp);
        return MapOrderResponse(order, paymentUrl);
    }

    public async Task<PagedResult<PaymentOrderResponse>> GetMyOrdersAsync(
        Guid userId,
        PaymentOrderQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        await ExpireStaleOrdersAsync(cancellationToken);

        var (items, totalCount) = await _paymentOrderRepository.GetPagedByUserIdAsync(
            userId,
            query.Page,
            query.PageSize,
            cancellationToken);

        return PagedResult<PaymentOrderResponse>.Create(
            items.Select(o => MapOrderResponse(o, paymentUrl: null)).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task<PaymentOrderResponse> GetMyOrderByCodeAsync(
        Guid userId,
        string orderCode,
        CancellationToken cancellationToken = default)
    {
        await ExpireStaleOrdersAsync(cancellationToken);

        var normalized = orderCode.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            throw new BadRequestException("Mã đơn hàng không hợp lệ.");
        }

        var order = await _paymentOrderRepository.GetByOrderCodeAsync(normalized, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đơn thanh toán.");

        if (order.UserId != userId)
        {
            throw new ForbiddenException("Bạn không có quyền xem đơn thanh toán này.");
        }

        return MapOrderResponse(order, paymentUrl: null);
    }

    public async Task<PagedResult<AdminPaymentOrderResponse>> GetAllOrdersForAdminAsync(
        AdminPaymentOrderQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        await ExpireStaleOrdersAsync(cancellationToken);

        var (items, totalCount) = await _paymentOrderRepository.GetPagedForAdminAsync(
            query.Search,
            query.Status,
            query.Page,
            query.PageSize,
            cancellationToken);

        var mapped = items.Select(o => new AdminPaymentOrderResponse(
            o.Id,
            o.UserId,
            o.User.Email,
            o.User.DisplayName,
            o.OrderCode,
            o.AmountVnd,
            o.CreditsAdded,
            o.Status,
            o.CreatedAt,
            o.CreatedAt.AddMinutes(OrderExpiryMinutes),
            o.PaidAt)).ToList();

        return PagedResult<AdminPaymentOrderResponse>.Create(mapped, query.Page, query.PageSize, totalCount);
    }

    public async Task ConfirmOrderManuallyAsync(string orderCode, CancellationToken cancellationToken = default)
    {
        var normalized = orderCode.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            throw new BadRequestException("Mã đơn hàng không hợp lệ.");
        }

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var order = await _paymentOrderRepository.GetByOrderCodeWithUserAsync(normalized, ct)
                ?? throw new NotFoundException($"Không tìm thấy đơn thanh toán với mã '{normalized}'.");

            if (order.Status == PaymentOrderStatus.Paid)
            {
                throw new ConflictException($"Đơn hàng '{order.OrderCode}' đã được xác nhận thanh toán trước đó.");
            }

            var nowUtc = DateTime.UtcNow;
            var claimed = await _paymentOrderRepository.TryMarkAsPaidAsync(order.Id, nowUtc, ct);
            if (!claimed)
            {
                throw new ConflictException($"Đơn hàng '{order.OrderCode}' đã được xác nhận thanh toán trước đó.");
            }

            await _userRepository.AddPaidCreditsAtomicallyAsync(order.UserId, order.CreditsAdded, ct);
            var newBalance = await _userRepository.GetPaidCreditsNoTrackingAsync(order.UserId, ct);

            await _notificationRepository.AddAsync(
                NotificationFactory.PaymentSucceeded(order.UserId, order.OrderCode, order.CreditsAdded, newBalance),
                ct);
            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }

    public async Task<VnPayPaymentResultResponse> ProcessVnPayReturnAsync(
        IReadOnlyDictionary<string, string> queryParams,
        CancellationToken cancellationToken = default)
    {
        EnsureVnPayConfigured();

        var parsed = ParseAndVerifyVnPayCallback(queryParams);
        if (!parsed.IsValidSignature)
        {
            throw new BadRequestException("Chữ ký VNPay (vnp_SecureHash) không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(parsed.OrderCode))
        {
            throw new BadRequestException("Thiếu mã đơn hàng (vnp_TxnRef) từ VNPay.");
        }

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var order = await _paymentOrderRepository.GetByOrderCodeWithUserAsync(parsed.OrderCode, ct)
                ?? throw new NotFoundException($"Không tìm thấy đơn hàng '{parsed.OrderCode}'.");

            if (parsed.AmountVnd != order.AmountVnd)
            {
                throw new BadRequestException("Số tiền thanh toán từ VNPay không khớp giá trị đơn hàng.");
            }

            if (order.Status == PaymentOrderStatus.Paid)
            {
                return new VnPayPaymentResultResponse(
                    true,
                    order.OrderCode,
                    order.AmountVnd,
                    order.CreditsAdded,
                    order.Status,
                    parsed.ResponseCode,
                    parsed.TransactionNo,
                    parsed.BankCode,
                    order.PaidAt,
                    "Thanh toán thành công. Credit đã được cộng vào tài khoản của bạn.");
            }

            if (!parsed.IsPaymentSuccess)
            {
                return new VnPayPaymentResultResponse(
                    false,
                    order.OrderCode,
                    order.AmountVnd,
                    order.CreditsAdded,
                    order.Status,
                    parsed.ResponseCode,
                    parsed.TransactionNo,
                    parsed.BankCode,
                    order.PaidAt,
                    GetVnPayErrorMessage(parsed.ResponseCode));
            }

            var nowUtc = DateTime.UtcNow;
            var claimed = await _paymentOrderRepository.TryMarkAsPaidAsync(order.Id, nowUtc, ct);
            if (!claimed)
            {
                return new VnPayPaymentResultResponse(
                    true,
                    order.OrderCode,
                    order.AmountVnd,
                    order.CreditsAdded,
                    PaymentOrderStatus.Paid,
                    parsed.ResponseCode,
                    parsed.TransactionNo,
                    parsed.BankCode,
                    order.PaidAt ?? nowUtc,
                    "Thanh toán thành công. Credit đã được cộng vào tài khoản của bạn.");
            }

            await _userRepository.AddPaidCreditsAtomicallyAsync(order.UserId, order.CreditsAdded, ct);
            var newBalance = await _userRepository.GetPaidCreditsNoTrackingAsync(order.UserId, ct);

            await _notificationRepository.AddAsync(
                NotificationFactory.PaymentSucceeded(order.UserId, order.OrderCode, order.CreditsAdded, newBalance),
                ct);
            await _unitOfWork.SaveChangesAsync(ct);

            return new VnPayPaymentResultResponse(
                true,
                order.OrderCode,
                order.AmountVnd,
                order.CreditsAdded,
                PaymentOrderStatus.Paid,
                parsed.ResponseCode,
                parsed.TransactionNo,
                parsed.BankCode,
                nowUtc,
                $"Thanh toán thành công! Đã cộng {order.CreditsAdded} Credit vào tài khoản.");
        }, cancellationToken);
    }

    public async Task<VnPayIpnResponse> ProcessVnPayIpnAsync(
        IReadOnlyDictionary<string, string> queryParams,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_vnPayOptions.HashSecret))
        {
            return new VnPayIpnResponse("99", "VNPay HashSecret is not configured");
        }

        var parsed = ParseAndVerifyVnPayCallback(queryParams);
        if (!parsed.IsValidSignature)
        {
            return new VnPayIpnResponse("97", "Invalid signature");
        }

        if (string.IsNullOrWhiteSpace(parsed.OrderCode) || parsed.AmountVnd <= 0)
        {
            return new VnPayIpnResponse("99", "Invalid parameters");
        }

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var order = await _paymentOrderRepository.GetByOrderCodeWithUserAsync(parsed.OrderCode, ct);
            if (order is null)
            {
                return new VnPayIpnResponse("01", "Order not found");
            }

            if (parsed.AmountVnd != order.AmountVnd)
            {
                return new VnPayIpnResponse("04", "Invalid amount");
            }

            if (order.Status == PaymentOrderStatus.Paid)
            {
                return new VnPayIpnResponse("02", "Order already confirmed");
            }

            if (parsed.IsPaymentSuccess)
            {
                var nowUtc = DateTime.UtcNow;
                var claimed = await _paymentOrderRepository.TryMarkAsPaidAsync(order.Id, nowUtc, ct);
                if (!claimed)
                {
                    return new VnPayIpnResponse("02", "Order already confirmed");
                }

                await _userRepository.AddPaidCreditsAtomicallyAsync(order.UserId, order.CreditsAdded, ct);
                var newBalance = await _userRepository.GetPaidCreditsNoTrackingAsync(order.UserId, ct);

                await _notificationRepository.AddAsync(
                    NotificationFactory.PaymentSucceeded(order.UserId, order.OrderCode, order.CreditsAdded, newBalance),
                    ct);
                await _unitOfWork.SaveChangesAsync(ct);
            }
            else if (order.Status == PaymentOrderStatus.Pending && order.CreatedAt.AddMinutes(OrderExpiryMinutes) <= DateTime.UtcNow)
            {
                order.Status = PaymentOrderStatus.Expired;
                _paymentOrderRepository.Update(order);
                await _unitOfWork.SaveChangesAsync(ct);
            }

            return new VnPayIpnResponse("00", "Confirm Success");
        }, cancellationToken);
    }

    private string CreateVnPayPaymentUrl(PaymentOrder order, string clientIp)
    {
        var createDateVn = order.CreatedAt.Add(VietnamOffset);
        var expireDateVn = createDateVn.AddMinutes(OrderExpiryMinutes);

        var normalizedIp = string.IsNullOrWhiteSpace(clientIp) || clientIp == "::1"
            ? "127.0.0.1"
            : clientIp.Trim();

        var parameters = new Dictionary<string, string>
        {
            ["vnp_Version"] = string.IsNullOrWhiteSpace(_vnPayOptions.Version) ? "2.1.0" : _vnPayOptions.Version,
            ["vnp_Command"] = string.IsNullOrWhiteSpace(_vnPayOptions.Command) ? "pay" : _vnPayOptions.Command,
            ["vnp_TmnCode"] = _vnPayOptions.TmnCode.Trim(),
            ["vnp_Amount"] = (order.AmountVnd * 100L).ToString(),
            ["vnp_CreateDate"] = createDateVn.ToString("yyyyMMddHHmmss"),
            ["vnp_ExpireDate"] = expireDateVn.ToString("yyyyMMddHHmmss"),
            ["vnp_CurrCode"] = string.IsNullOrWhiteSpace(_vnPayOptions.CurrCode) ? "VND" : _vnPayOptions.CurrCode,
            ["vnp_IpAddr"] = normalizedIp,
            ["vnp_Locale"] = string.IsNullOrWhiteSpace(_vnPayOptions.Locale) ? "vn" : _vnPayOptions.Locale,
            ["vnp_OrderInfo"] = $"Thanh toan goi Credit DocuQuiz {order.OrderCode}",
            ["vnp_OrderType"] = string.IsNullOrWhiteSpace(_vnPayOptions.OrderType) ? "other" : _vnPayOptions.OrderType,
            ["vnp_ReturnUrl"] = _vnPayOptions.ReturnUrl.Trim(),
            ["vnp_TxnRef"] = order.OrderCode
        };

        return VnPayLibrary.BuildPaymentUrl(_vnPayOptions.BaseUrl.Trim(), _vnPayOptions.HashSecret.Trim(), parameters);
    }

    private ParsedVnPayCallback ParseAndVerifyVnPayCallback(IReadOnlyDictionary<string, string> queryParams)
    {
        queryParams.TryGetValue("vnp_SecureHash", out var secureHash);
        queryParams.TryGetValue("vnp_TxnRef", out var txnRef);
        queryParams.TryGetValue("vnp_Amount", out var rawAmount);
        queryParams.TryGetValue("vnp_ResponseCode", out var responseCode);
        queryParams.TryGetValue("vnp_TransactionStatus", out var transactionStatus);
        queryParams.TryGetValue("vnp_TransactionNo", out var transactionNo);
        queryParams.TryGetValue("vnp_BankCode", out var bankCode);

        var isValidSignature = VnPayLibrary.ValidateSignature(
            queryParams,
            _vnPayOptions.HashSecret.Trim(),
            secureHash ?? string.Empty);

        var amountVnd = long.TryParse(rawAmount, out var amountX100) && amountX100 > 0
            ? amountX100 / 100L
            : 0L;

        var code = responseCode ?? string.Empty;
        var isSuccess = code == "00" &&
                        (string.IsNullOrEmpty(transactionStatus) || transactionStatus == "00");

        return new ParsedVnPayCallback(
            isValidSignature,
            (txnRef ?? string.Empty).Trim().ToUpperInvariant(),
            amountVnd,
            code,
            transactionNo,
            bankCode,
            isSuccess);
    }

    private void EnsureVnPayConfigured()
    {
        if (string.IsNullOrWhiteSpace(_vnPayOptions.TmnCode) ||
            _vnPayOptions.TmnCode.StartsWith("YOUR_", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(_vnPayOptions.HashSecret) ||
            _vnPayOptions.HashSecret.StartsWith("YOUR_", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("Cấu hình VNPay Sandbox (TmnCode / HashSecret) chưa được thiết lập trong appsettings.json.");
        }
    }

    private Task<int> ExpireStaleOrdersAsync(CancellationToken cancellationToken)
        => _paymentOrderRepository.ExpirePendingOrdersBeforeAsync(
            DateTime.UtcNow.AddMinutes(-OrderExpiryMinutes),
            cancellationToken);

    private async Task<string> GenerateUniqueOrderCodeAsync(CancellationToken cancellationToken)
    {
        var datePart = DateTime.UtcNow.Add(VietnamOffset).ToString("yyMMdd");
        for (var i = 0; i < 5; i++)
        {
            var randomPart = SlugHelper.GenerateRandomToken(6).ToUpperInvariant();
            var candidate = $"DQ{datePart}{randomPart}";
            if (!await _paymentOrderRepository.OrderCodeExistsAsync(candidate, cancellationToken))
            {
                return candidate;
            }
        }

        return $"DQ{datePart}{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
    }

    private static PaymentOrderResponse MapOrderResponse(PaymentOrder order, string? paymentUrl)
        => new(
            order.Id,
            order.OrderCode,
            order.AmountVnd,
            order.CreditsAdded,
            order.Status,
            paymentUrl,
            order.CreatedAt,
            order.CreatedAt.AddMinutes(OrderExpiryMinutes),
            order.PaidAt);

    private static string GetVnPayErrorMessage(string responseCode) => responseCode switch
    {
        "07" => "Giao dịch bị nghi ngờ gian lận.",
        "09" => "Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking.",
        "10" => "Xác thực thông tin thẻ/tài khoản quá 3 lần không thành công.",
        "11" => "Đã hết hạn chờ thanh toán. Vui lòng tạo đơn mới.",
        "12" => "Thẻ/Tài khoản của bạn đang bị khóa.",
        "13" => "Nhập sai mật khẩu OTP quá số lần quy định.",
        "24" => "Bạn đã hủy giao dịch thanh toán.",
        "51" => "Tài khoản không đủ số dư để thực hiện giao dịch.",
        "65" => "Tài khoản đã vượt quá hạn mức giao dịch trong ngày.",
        "75" => "Ngân hàng thanh toán đang bảo trì.",
        "79" => "Nhập sai mật khẩu thanh toán quá số lần quy định.",
        _ => $"Thanh toán không thành công (mã lỗi VNPay: {responseCode})."
    };

    private sealed record ParsedVnPayCallback(
        bool IsValidSignature,
        string OrderCode,
        long AmountVnd,
        string ResponseCode,
        string? TransactionNo,
        string? BankCode,
        bool IsPaymentSuccess);
}
