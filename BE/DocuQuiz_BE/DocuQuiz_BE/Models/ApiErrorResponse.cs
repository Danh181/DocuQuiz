using System.Text.Json.Serialization;

namespace DocuQuiz_BE.Models;

public sealed record ApiErrorResponse(
    int StatusCode,
    string Message,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    IReadOnlyDictionary<string, string[]>? Errors = null);
