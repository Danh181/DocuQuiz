namespace DocuQuiz_BE.BLL.Services.Interfaces;

public sealed record GoogleUserPayload(
    string GoogleId,
    string Email,
    string Name,
    bool EmailVerified);

public interface IGoogleTokenValidator
{
    Task<GoogleUserPayload> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default);
}
