using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Interfaces;
using Google.Apis.Auth;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class GoogleTokenValidator : IGoogleTokenValidator
{
    private readonly GoogleAuthOptions _options;
    private readonly ILogger<GoogleTokenValidator> _logger;

    public GoogleTokenValidator(IOptions<GoogleAuthOptions> options, ILogger<GoogleTokenValidator> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task<GoogleUserPayload> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_options.ClientId))
        {
            throw new ExternalServiceException("Hệ thống chưa cấu hình GoogleAuth:ClientId trong appsettings.json.");
        }

        var audiences = _options.ClientId
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        if (audiences.Length == 0)
        {
            throw new ExternalServiceException("Hệ thống chưa cấu hình GoogleAuth:ClientId hợp lệ.");
        }

        try
        {
            var settings = new GoogleJsonWebSignature.ValidationSettings
            {
                Audience = audiences
            };

            var payload = await GoogleJsonWebSignature.ValidateAsync(idToken.Trim(), settings);
            if (payload is null || string.IsNullOrWhiteSpace(payload.Subject) || string.IsNullOrWhiteSpace(payload.Email))
            {
                throw new UnauthorizedException("Google ID token thiếu thông tin định danh người dùng.");
            }

            return new GoogleUserPayload(
                payload.Subject,
                payload.Email,
                payload.Name ?? string.Empty,
                payload.EmailVerified);
        }
        catch (InvalidJwtException ex)
        {
            _logger.LogWarning(ex, "Invalid Google ID token received.");
            throw new UnauthorizedException("Google ID token không hợp lệ hoặc đã hết hạn.");
        }
        catch (Exception ex) when (ex is not AppException and not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to validate Google ID token.");
            throw new ExternalServiceException("Không thể xác thực tài khoản Google lúc này. Vui lòng thử lại sau.");
        }
    }
}
