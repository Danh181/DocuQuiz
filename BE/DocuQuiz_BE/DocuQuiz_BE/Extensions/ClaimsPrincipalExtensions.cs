using System.Security.Claims;
using DocuQuiz_BE.BLL.Exceptions;

namespace DocuQuiz_BE.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetRequiredUserId(this ClaimsPrincipal principal)
    {
        var userId = principal.GetOptionalUserId();
        if (!userId.HasValue)
        {
            throw new UnauthorizedException("Token xác thực không hợp lệ hoặc đã hết hạn.");
        }

        return userId.Value;
    }

    public static Guid? GetOptionalUserId(this ClaimsPrincipal principal)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? principal.FindFirstValue("sub");

        return Guid.TryParse(raw, out var id) && id != Guid.Empty ? id : null;
    }

    public static bool IsAdmin(this ClaimsPrincipal principal)
        => principal.IsInRole("Admin");
}
