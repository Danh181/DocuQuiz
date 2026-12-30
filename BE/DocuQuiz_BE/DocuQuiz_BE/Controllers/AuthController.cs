using DocuQuiz_BE.BLL.DTOs.Auth;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Common;
using DocuQuiz_BE.Extensions;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DocuQuiz_BE.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register/send-otp")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.OtpSend)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> SendRegisterOtp(
        [FromBody] SendOtpRequest request,
        CancellationToken cancellationToken)
    {
        await _authService.SendRegisterOtpAsync(request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Mã OTP xác thực đã được gửi đến email của bạn. Mã có hiệu lực trong 5 phút."));
    }

    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse>> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        await _authService.RegisterAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new ApiResponse(
            StatusCodes.Status201Created,
            "Đăng ký tài khoản thành công."));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(AuthTokenApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthTokenApiResponse>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.LoginAsync(request, cancellationToken);
        return Ok(new AuthTokenApiResponse(
            StatusCodes.Status200OK,
            "Đăng nhập thành công.",
            result.AccessToken,
            result.RefreshToken));
    }

    [HttpPost("google")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(AuthTokenApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthTokenApiResponse>> GoogleLogin(
        [FromBody] GoogleLoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.GoogleLoginAsync(request, cancellationToken);
        return Ok(new AuthTokenApiResponse(
            StatusCodes.Status200OK,
            "Đăng nhập bằng Google thành công.",
            result.AccessToken,
            result.RefreshToken));
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.OtpSend)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ForgotPassword(
        [FromBody] SendOtpRequest request,
        CancellationToken cancellationToken)
    {
        await _authService.SendForgotPasswordOtpAsync(request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Mã OTP đặt lại mật khẩu đã được gửi đến email của bạn. Mã có hiệu lực trong 5 phút."));
    }

    [HttpPost("forgot-password/verify-otp")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> VerifyForgotPasswordOtp(
        [FromBody] VerifyOtpRequest request,
        CancellationToken cancellationToken)
    {
        await _authService.VerifyForgotPasswordOtpAsync(request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Mã OTP hợp lệ. Bạn có thể đặt lại mật khẩu mới."));
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        await _authService.ResetPasswordAsync(request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới."));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    [ProducesResponseType(typeof(AuthTokenApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthTokenApiResponse>> Refresh(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.RefreshTokenAsync(request, cancellationToken);
        return Ok(new AuthTokenApiResponse(
            StatusCodes.Status200OK,
            "Làm mới token thành công.",
            result.AccessToken,
            result.RefreshToken));
    }

    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> Logout(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _authService.LogoutAsync(userId, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đăng xuất thành công."));
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<UserProfileResponse>>> GetMe(CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        var profile = await _authService.GetMeAsync(userId, cancellationToken);
        return Ok(new ApiResponse<UserProfileResponse>(
            StatusCodes.Status200OK,
            "Lấy thông tin tài khoản thành công.",
            profile));
    }

    [HttpPut("profile")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> UpdateProfile(
        [FromBody] UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _authService.UpdateProfileAsync(userId, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Cập nhật thông tin cá nhân thành công."));
    }

    [HttpPut("change-password")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse>> ChangePassword(
        [FromBody] ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetRequiredUserId();
        await _authService.ChangePasswordAsync(userId, request, cancellationToken);
        return Ok(new ApiResponse(
            StatusCodes.Status200OK,
            "Đổi mật khẩu thành công."));
    }
}
