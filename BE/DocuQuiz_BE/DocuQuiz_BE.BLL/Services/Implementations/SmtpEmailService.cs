using System.Net.Http.Json;
using System.Text.Json;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class SmtpEmailService : IEmailService
{
    public const string BrevoHttpClientName = "BrevoEmailClient";
    public const string GasHttpClientName = "GoogleAppsScriptEmailClient";
    private const string BrevoEndpoint = "https://api.brevo.com/v3/smtp/email";

    private readonly SmtpOptions _smtpOptions;
    private readonly BrevoOptions _brevoOptions;
    private readonly GoogleAppsScriptOptions _gasOptions;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(
        IOptions<SmtpOptions> smtpOptions,
        IOptions<BrevoOptions> brevoOptions,
        IOptions<GoogleAppsScriptOptions> gasOptions,
        IHttpClientFactory httpClientFactory,
        ILogger<SmtpEmailService> logger)
    {
        _smtpOptions = smtpOptions.Value;
        _brevoOptions = brevoOptions.Value;
        _gasOptions = gasOptions.Value;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task SendOtpEmailAsync(
        string toEmail,
        string otpCode,
        EmailOtpPurpose purpose,
        int expireMinutes,
        CancellationToken cancellationToken = default)
    {
        var (subject, textBody, htmlBody) = BuildOtpEmailContent(otpCode, purpose, expireMinutes);

        if (!string.IsNullOrWhiteSpace(_gasOptions.WebhookUrl))
        {
            await SendViaGoogleAppsScriptAsync(toEmail, subject, textBody, htmlBody, cancellationToken);
            return;
        }

        if (!string.IsNullOrWhiteSpace(_brevoOptions.ApiKey))
        {
            await SendViaBrevoHttpAsync(toEmail, subject, textBody, htmlBody, cancellationToken);
            return;
        }

        await SendViaSmtpAsync(toEmail, subject, textBody, htmlBody, cancellationToken);
    }

    private async Task SendViaGoogleAppsScriptAsync(
        string toEmail,
        string subject,
        string textBody,
        string htmlBody,
        CancellationToken cancellationToken)
    {
        var webhookUrl = _gasOptions.WebhookUrl.Trim();
        if (!Uri.TryCreate(webhookUrl, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
        {
            throw new ExternalServiceException("Cấu hình GoogleAppsScript:WebhookUrl không hợp lệ.");
        }

        var payload = new Dictionary<string, object?>
        {
            ["to"] = toEmail,
            ["subject"] = subject,
            ["text"] = textBody,
            ["html"] = htmlBody
        };

        if (!string.IsNullOrWhiteSpace(_gasOptions.Secret))
        {
            payload["secret"] = _gasOptions.Secret.Trim();
        }

        try
        {
            var client = _httpClientFactory.CreateClient(GasHttpClientName);
            client.Timeout = TimeSpan.FromSeconds(20);

            using var response = await client.PostAsJsonAsync(uri, payload, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Google Apps Script email webhook returned HTTP {StatusCode}: {Body}", (int)response.StatusCode, Truncate(body, 300));
                throw new ExternalServiceException("Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.");
            }

            if (!IsGoogleAppsScriptOkResponse(body))
            {
                _logger.LogError("Google Apps Script email webhook returned unexpected response: {Body}", Truncate(body, 300));
                throw new ExternalServiceException("Dịch vụ gửi email Google Apps Script chưa phản hồi hợp lệ. Vui lòng kiểm tra lại cấu hình triển khai Web App (Who has access: Anyone).");
            }
        }
        catch (Exception ex) when (ex is not AppException and not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to send OTP email to {Email} via Google Apps Script webhook", toEmail);
            throw new ExternalServiceException("Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.");
        }
    }

    private static bool IsGoogleAppsScriptOkResponse(string body)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return false;
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty("ok", out var okProp))
            {
                return okProp.ValueKind == JsonValueKind.True;
            }
        }
        catch
        {
            // Non-JSON response (e.g., Google sign-in HTML page or Apps Script exception page)
        }

        return false;
    }

    private static string Truncate(string value, int maxLength)
        => string.IsNullOrEmpty(value) || value.Length <= maxLength ? value : value[..maxLength];

    private async Task SendViaBrevoHttpAsync(
        string toEmail,
        string subject,
        string textBody,
        string htmlBody,
        CancellationToken cancellationToken)
    {
        var senderEmail = !string.IsNullOrWhiteSpace(_brevoOptions.SenderEmail)
            ? _brevoOptions.SenderEmail.Trim()
            : !string.IsNullOrWhiteSpace(_smtpOptions.SenderEmail)
                ? _smtpOptions.SenderEmail.Trim()
                : _smtpOptions.Username.Trim();

        if (string.IsNullOrWhiteSpace(senderEmail))
        {
            throw new ExternalServiceException("Hệ thống chưa cấu hình Brevo:SenderEmail.");
        }

        var senderName = !string.IsNullOrWhiteSpace(_brevoOptions.SenderName)
            ? _brevoOptions.SenderName.Trim()
            : "DocuQuiz";

        var payload = new
        {
            sender = new { name = senderName, email = senderEmail },
            to = new[] { new { email = toEmail } },
            subject,
            htmlContent = htmlBody,
            textContent = textBody
        };

        try
        {
            var client = _httpClientFactory.CreateClient(BrevoHttpClientName);
            client.Timeout = TimeSpan.FromSeconds(15);

            using var request = new HttpRequestMessage(HttpMethod.Post, BrevoEndpoint)
            {
                Content = JsonContent.Create(payload)
            };
            request.Headers.Add("api-key", _brevoOptions.ApiKey.Trim());
            request.Headers.Add("accept", "application/json");

            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogError("Brevo API returned HTTP {StatusCode}: {Body}", (int)response.StatusCode, body);
                throw new ExternalServiceException("Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.");
            }
        }
        catch (Exception ex) when (ex is not AppException and not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to send OTP email to {Email} via Brevo HTTP API", toEmail);
            throw new ExternalServiceException("Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.");
        }
    }

    private async Task SendViaSmtpAsync(
        string toEmail,
        string subject,
        string textBody,
        string htmlBody,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_smtpOptions.Host) ||
            string.IsNullOrWhiteSpace(_smtpOptions.Username) ||
            string.IsNullOrWhiteSpace(_smtpOptions.Password))
        {
            throw new ExternalServiceException("Hệ thống chưa cấu hình dịch vụ gửi email (GoogleAppsScript, Brevo hoặc Smtp).");
        }

        var senderEmail = string.IsNullOrWhiteSpace(_smtpOptions.SenderEmail)
            ? _smtpOptions.Username.Trim()
            : _smtpOptions.SenderEmail.Trim();

        var senderName = string.IsNullOrWhiteSpace(_smtpOptions.SenderName)
            ? "DocuQuiz"
            : _smtpOptions.SenderName.Trim();

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(senderName, senderEmail));
        message.To.Add(MailboxAddress.Parse(toEmail));
        message.Subject = subject;

        var bodyBuilder = new BodyBuilder
        {
            TextBody = textBody,
            HtmlBody = htmlBody
        };
        message.Body = bodyBuilder.ToMessageBody();

        try
        {
            using var client = new SmtpClient { Timeout = 15_000 };
            var socketOptions = _smtpOptions.UseSsl || _smtpOptions.Port == 465
                ? SecureSocketOptions.SslOnConnect
                : SecureSocketOptions.StartTls;

            await client.ConnectAsync(_smtpOptions.Host.Trim(), _smtpOptions.Port, socketOptions, cancellationToken);
            await client.AuthenticateAsync(_smtpOptions.Username.Trim(), _smtpOptions.Password, cancellationToken);
            await client.SendAsync(message, cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);
        }
        catch (Exception ex) when (ex is not AppException and not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to send OTP email to {Email} via SMTP host {Host}:{Port}", toEmail, _smtpOptions.Host, _smtpOptions.Port);
            throw new ExternalServiceException("Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.");
        }
    }

    private static (string Subject, string TextBody, string HtmlBody) BuildOtpEmailContent(
        string otpCode,
        EmailOtpPurpose purpose,
        int expireMinutes)
    {
        var (subject, heading, intro) = purpose switch
        {
            EmailOtpPurpose.Register => (
                $"[DocuQuiz] Mã OTP xác thực đăng ký tài khoản: {otpCode}",
                "Xác thực email đăng ký DocuQuiz",
                "Cảm ơn bạn đã đăng ký tài khoản DocuQuiz. Vui lòng nhập mã OTP bên dưới để hoàn tất đăng ký:"),
            EmailOtpPurpose.ResetPassword => (
                $"[DocuQuiz] Mã OTP đặt lại mật khẩu: {otpCode}",
                "Đặt lại mật khẩu DocuQuiz",
                "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản DocuQuiz của bạn. Vui lòng nhập mã OTP bên dưới để tiếp tục:"),
            _ => (
                $"[DocuQuiz] Mã xác thực OTP: {otpCode}",
                "Mã xác thực DocuQuiz",
                "Vui lòng sử dụng mã OTP bên dưới:")
        };

        var textBody = $"{heading}\n\n{intro}\n\nMã OTP của bạn: {otpCode}\nMã có hiệu lực trong {expireMinutes} phút. Không chia sẻ mã này cho bất kỳ ai.\n\nNếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.";

        var htmlBody = $"""
            <!DOCTYPE html>
            <html lang="vi">
            <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
              <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e2e8f0;">
                <h2 style="margin:0 0 12px;font-size:20px;color:#4f46e5;">{heading}</h2>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">{intro}</p>
                <div style="text-align:center;margin:24px 0;padding:18px;background:#eef2ff;border-radius:12px;border:1px dashed #818cf8;">
                  <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#312e81;">{otpCode}</span>
                </div>
                <p style="margin:0 0 8px;font-size:14px;color:#475569;">
                  Mã có hiệu lực trong <strong>{expireMinutes} phút</strong>. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.
                </p>
                <p style="margin:0;font-size:13px;color:#94a3b8;">
                  Nếu bạn không thực hiện yêu cầu này, bạn có thể bỏ qua email này một cách an toàn.
                </p>
              </div>
            </body>
            </html>
            """;

        return (subject, textBody, htmlBody);
    }
}
