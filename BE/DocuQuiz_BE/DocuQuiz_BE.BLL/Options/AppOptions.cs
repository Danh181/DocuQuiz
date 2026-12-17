namespace DocuQuiz_BE.BLL.Options;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public string SecretKey { get; set; } = string.Empty;
    public string Issuer { get; set; } = "DocuQuiz_BE";
    public string Audience { get; set; } = "DocuQuiz_FE";
    public int ExpiryMinutes { get; set; } = 1440;
    public int RefreshTokenExpiryDays { get; set; } = 7;
}

public sealed class GeminiOptions
{
    public const string SectionName = "Gemini";
    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "gemini-2.0-flash";
    public int TimeoutSeconds { get; set; } = 90;
}

public sealed class SePayOptions
{
    public const string SectionName = "SePay";
    public string WebhookApiKey { get; set; } = string.Empty;
    public string BankCode { get; set; } = string.Empty;
    public string BankAccountNumber { get; set; } = string.Empty;
    public string BankAccountName { get; set; } = string.Empty;
}
