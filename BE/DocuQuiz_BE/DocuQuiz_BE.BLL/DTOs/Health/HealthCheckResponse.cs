namespace DocuQuiz_BE.BLL.DTOs.Health;

public sealed record HealthCheckResponse(
    string Status,
    string Database,
    DateTime TimestampUtc);
