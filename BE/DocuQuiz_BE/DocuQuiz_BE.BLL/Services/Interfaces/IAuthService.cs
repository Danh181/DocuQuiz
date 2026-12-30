using DocuQuiz_BE.BLL.DTOs.Auth;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IAuthService
{
    Task SendRegisterOtpAsync(SendOtpRequest request, CancellationToken cancellationToken = default);
    Task<UserProfileResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> GoogleLoginAsync(GoogleLoginRequest request, CancellationToken cancellationToken = default);
    Task SendForgotPasswordOtpAsync(SendOtpRequest request, CancellationToken cancellationToken = default);
    Task VerifyForgotPasswordOtpAsync(VerifyOtpRequest request, CancellationToken cancellationToken = default);
    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> RefreshTokenAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default);
    Task LogoutAsync(Guid userId, RefreshTokenRequest request, CancellationToken cancellationToken = default);
    Task<TokenIdentityResult?> ResolveTokenIdentityAsync(string email, CancellationToken cancellationToken = default);
    Task<UserProfileResponse> GetMeAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<UserProfileResponse> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);
    Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken cancellationToken = default);
}
