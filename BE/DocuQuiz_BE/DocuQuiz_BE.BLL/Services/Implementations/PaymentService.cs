using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Payments;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.Extensions.Options;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public partial class PaymentService : IPaymentService
{
    private static readonly IReadOnlyList<CreditPackageResponse> Packages =
    [
        new("STARTER", "Gói Starter", 20, 20_000, "20 lượt tạo Quiz AI vĩnh viễn không hết hạn."),
        new("STANDARD", "Gói Standard", 50, 45_000, "50 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 10%)."),
        new("PRO", "Gói Pro", 150, 120_000, "150 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 20%).")
    ];

    private readonly IPaymentOrderRepository _paymentOrderRepository;
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly SePayOptions _sePayOptions;

    public PaymentService(
        IPaymentOrderRepository paymentOrderRepository,
        IUserRepository userRepository,
        IUnitOfWork unitOfWork,
        IOptions<SePayOptions> sePayOptions)
    {
        _paymentOrderRepository = paymentOrderRepository;
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
        _sePayOptions = sePayOptions.Value;
    }

    public IReadOnlyList<CreditPackageResponse> GetPackages() => Packages;

    public async Task<PaymentOrderResponse> CreateOrderAsync(
        Guid userId,
        CreatePaymentOrderRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        var packageCode = request.PackageCode.Trim().ToUpperInvariant();
        var selectedPackage = Packages.FirstOrDefault(p => p.Code == packageCode)
            ?? throw new BadRequestException($"Gói Credit '{request.PackageCode}' không tồn tại. Các gói hợp lệ: STARTER, STANDARD, PRO.");

        var orderCode = await GenerateUniqueOrderCodeAsync(cancellationToken);

        var order = new PaymentOrder
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OrderCode = orderCode,
            AmountVnd = selectedPackage.AmountVnd,
            CreditsAdded = selectedPackage.Credits,
            Status = PaymentOrderStatus.Pending,
            CreatedAt = DateTime.UtcNow
        };

        await _paymentOrderRepository.AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return MapOrderResponse(order);
    }

    public async Task<PagedResult<PaymentOrderResponse>> GetMyOrdersAsync(
        Guid userId,
        PaymentOrderQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _paymentOrderRepository.GetPagedByUserIdAsync(
            userId,
            query.Page,
            query.PageSize,
            cancellationToken);

        return PagedResult<PaymentOrderResponse>.Create(
            items.Select(MapOrderResponse).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task<PaymentOrderResponse> GetMyOrderByCodeAsync(
        Guid userId,
        string orderCode,
        CancellationToken cancellationToken = default)
    {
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

        return MapOrderResponse(order);
    }

    public async Task<SePayWebhookResultResponse> ProcessSePayWebhookAsync(
        string? authorizationHeader,
        SePayWebhookRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateWebhookApiKey(authorizationHeader);

        if (!string.Equals(request.TransferType, "in", StringComparison.OrdinalIgnoreCase))
        {
            return new SePayWebhookResultResponse(true, "Bỏ qua giao dịch tiền ra (out).", null, null);
        }

        var orderCode = ExtractOrderCode(request);
        if (string.IsNullOrWhiteSpace(orderCode))
        {
            throw new BadRequestException("Không tìm thấy mã đơn hàng DocuQuiz (DQ...) trong nội dung chuyển khoản.");
        }

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var order = await _paymentOrderRepository.GetByOrderCodeWithUserAsync(orderCode, ct)
                ?? throw new NotFoundException($"Không tìm thấy đơn hàng với mã '{orderCode}'.");

            if (order.Status == PaymentOrderStatus.Paid)
            {
                return new SePayWebhookResultResponse(
                    true,
                    "Đơn hàng đã được xác nhận thanh toán trước đó (idempotent).",
                    order.OrderCode,
                    order.Status);
            }

            if (order.Status == PaymentOrderStatus.Expired)
            {
                throw new BadRequestException($"Đơn hàng '{order.OrderCode}' đã hết hạn.");
            }

            if (request.TransferAmount < order.AmountVnd)
            {
                throw new BadRequestException(
                    $"Số tiền chuyển ({request.TransferAmount} VND) nhỏ hơn giá trị đơn hàng ({order.AmountVnd} VND).");
            }

            order.Status = PaymentOrderStatus.Paid;
            order.PaidAt = DateTime.UtcNow;
            order.User.PaidCredits += order.CreditsAdded;

            _paymentOrderRepository.Update(order);
            _userRepository.Update(order.User);
            await _unitOfWork.SaveChangesAsync(ct);

            return new SePayWebhookResultResponse(
                true,
                $"Đã cộng thành công {order.CreditsAdded} Credit cho đơn hàng '{order.OrderCode}'.",
                order.OrderCode,
                order.Status);
        }, cancellationToken);
    }

    private void ValidateWebhookApiKey(string? authorizationHeader)
    {
        if (string.IsNullOrWhiteSpace(_sePayOptions.WebhookApiKey) ||
            _sePayOptions.WebhookApiKey.StartsWith("REPLACE_WITH_", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedException("SePay WebhookApiKey chưa được cấu hình trên máy chủ.");
        }

        if (string.IsNullOrWhiteSpace(authorizationHeader))
        {
            throw new UnauthorizedException("Thiếu header Authorization cho SePay Webhook.");
        }

        var incoming = authorizationHeader.Trim();
        if (incoming.StartsWith("Apikey ", StringComparison.OrdinalIgnoreCase))
        {
            incoming = incoming[7..].Trim();
        }
        else if (incoming.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            incoming = incoming[7..].Trim();
        }

        var expectedBytes = Encoding.UTF8.GetBytes(_sePayOptions.WebhookApiKey);
        var incomingBytes = Encoding.UTF8.GetBytes(incoming);

        if (expectedBytes.Length != incomingBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(expectedBytes, incomingBytes))
        {
            throw new UnauthorizedException("SePay Webhook API Key không hợp lệ.");
        }
    }

    private static string? ExtractOrderCode(SePayWebhookRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var codeMatch = OrderCodeRegex().Match(request.Code.Trim().ToUpperInvariant());
            if (codeMatch.Success)
            {
                return codeMatch.Value;
            }
        }

        var combined = $"{request.Content} {request.Description}".ToUpperInvariant();
        var match = OrderCodeRegex().Match(combined);
        return match.Success ? match.Value : null;
    }

    private async Task<string> GenerateUniqueOrderCodeAsync(CancellationToken cancellationToken)
    {
        var datePart = DateTime.UtcNow.AddHours(7).ToString("yyMMdd");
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

    private PaymentOrderResponse MapOrderResponse(PaymentOrder order)
    {
        var bankCode = _sePayOptions.BankCode ?? string.Empty;
        var accountNumber = _sePayOptions.BankAccountNumber ?? string.Empty;
        var accountName = _sePayOptions.BankAccountName ?? string.Empty;

        var qrUrl = string.IsNullOrWhiteSpace(bankCode) || string.IsNullOrWhiteSpace(accountNumber)
            ? string.Empty
            : $"https://img.vietqr.io/image/{Uri.EscapeDataString(bankCode)}-{Uri.EscapeDataString(accountNumber)}-compact2.png?amount={order.AmountVnd}&addInfo={Uri.EscapeDataString(order.OrderCode)}&accountName={Uri.EscapeDataString(accountName)}";

        return new PaymentOrderResponse(
            order.Id,
            order.OrderCode,
            order.AmountVnd,
            order.CreditsAdded,
            order.Status,
            qrUrl,
            order.OrderCode,
            bankCode,
            accountNumber,
            accountName,
            order.CreatedAt,
            order.PaidAt);
    }

    [GeneratedRegex(@"DQ[0-9]{6}[A-Z0-9]{6}", RegexOptions.IgnoreCase)]
    private static partial Regex OrderCodeRegex();
}
