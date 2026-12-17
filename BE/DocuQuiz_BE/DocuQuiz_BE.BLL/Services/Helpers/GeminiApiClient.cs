using System.Text;
using System.Text.Json;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using Microsoft.Extensions.Options;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public sealed record GeneratedQuestionItem(
    string Content,
    IReadOnlyList<string> Options,
    int CorrectOptionIndex,
    string? Explanation);

public interface IGeminiApiClient
{
    Task<IReadOnlyList<GeneratedQuestionItem>> ParseDocWithKeyAsync(
        string documentText,
        int maxQuestions,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GeneratedQuestionItem>> GenerateFromRawTextAsync(
        string chapterText,
        int questionCount,
        string difficulty,
        string language,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GeneratedQuestionItem>> GenerateFromImagesAsync(
        IReadOnlyList<(string MimeType, byte[] Content)> images,
        int questionCount,
        string difficulty,
        string language,
        CancellationToken cancellationToken = default);
}

public class GeminiApiClient : IGeminiApiClient
{
    public const string HttpClientName = "GeminiClient";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly GeminiOptions _options;

    public GeminiApiClient(IHttpClientFactory httpClientFactory, IOptions<GeminiOptions> options)
    {
        _httpClientFactory = httpClientFactory;
        _options = options.Value;
    }

    public Task<IReadOnlyList<GeneratedQuestionItem>> ParseDocWithKeyAsync(
        string documentText,
        int maxQuestions,
        CancellationToken cancellationToken = default)
    {
        var prompt = $$"""
            Bạn là hệ thống trích xuất câu hỏi trắc nghiệm chính xác cao cho ứng dụng DocuQuiz.
            Hãy đọc nội dung tài liệu có sẵn câu hỏi & đáp án dưới đây và trích xuất tối đa {{maxQuestions}} câu hỏi trắc nghiệm.
            Yêu cầu bắt buộc:
            - Giữ đúng nội dung câu hỏi và đáp án đúng theo tài liệu gốc.
            - Mỗi câu hỏi có chính xác 4 đáp án trong mảng "options" (không kèm ký tự A., B., C., D. ở đầu nếu đã tách rõ).
            - "correctOptionIndex" là chỉ số 0-based (0, 1, 2, hoặc 3).
            - "explanation" giải thích ngắn gọn tại sao đáp án đó đúng.
            - Trả về DUY NHẤT JSON array hợp lệ theo schema:
            [{"content":"...","options":["...","...","...","..."],"correctOptionIndex":0,"explanation":"..."}]

            Nội dung tài liệu:
            {{documentText}}
            """;

        var parts = new object[] { new { text = prompt } };
        return CallGeminiAndParseAsync(parts, cancellationToken);
    }

    public Task<IReadOnlyList<GeneratedQuestionItem>> GenerateFromRawTextAsync(
        string chapterText,
        int questionCount,
        string difficulty,
        string language,
        CancellationToken cancellationToken = default)
    {
        var langLabel = language.Equals("en", StringComparison.OrdinalIgnoreCase) ? "English" : "Tiếng Việt";
        var prompt = $$"""
            Bạn là trợ lý học tập AI của DocuQuiz.
            Dựa hoàn toàn vào nội dung giáo trình dưới đây, hãy tạo chính xác {{questionCount}} câu hỏi trắc nghiệm chất lượng cao.
            - Ngôn ngữ: {{langLabel}}
            - Mức độ khó: {{difficulty}}
            - Mỗi câu hỏi phải có chính xác 4 phương án trong "options" (3 phương án nhiễu hợp lý, 1 đáp án đúng duy nhất).
            - "correctOptionIndex" là số nguyên từ 0 đến 3.
            - "explanation" giải thích súc tích căn cứ theo tài liệu.
            - Trả về DUY NHẤT JSON array hợp lệ theo schema:
            [{"content":"...","options":["...","...","...","..."],"correctOptionIndex":0,"explanation":"..."}]

            Nội dung chương/tài liệu:
            {{chapterText}}
            """;

        var parts = new object[] { new { text = prompt } };
        return CallGeminiAndParseAsync(parts, cancellationToken);
    }

    public Task<IReadOnlyList<GeneratedQuestionItem>> GenerateFromImagesAsync(
        IReadOnlyList<(string MimeType, byte[] Content)> images,
        int questionCount,
        string difficulty,
        string language,
        CancellationToken cancellationToken = default)
    {
        var langLabel = language.Equals("en", StringComparison.OrdinalIgnoreCase) ? "English" : "Tiếng Việt";
        var prompt = $$"""
            Bạn là trợ lý học tập AI của DocuQuiz.
            Hãy đọc nội dung từ các hình ảnh đính kèm (đề cương, slide, trang sách) và tạo tối đa {{questionCount}} câu hỏi trắc nghiệm bám sát nội dung ảnh.
            - Ngôn ngữ: {{langLabel}}
            - Mức độ khó: {{difficulty}}
            - Nếu ảnh đã có sẵn câu hỏi và đáp án thì ưu tiên trích xuất chính xác.
            - Mỗi câu hỏi có chính xác 4 phương án trong "options", "correctOptionIndex" từ 0 đến 3, kèm "explanation" ngắn gọn.
            - Trả về DUY NHẤT JSON array hợp lệ theo schema:
            [{"content":"...","options":["...","...","...","..."],"correctOptionIndex":0,"explanation":"..."}]
            """;

        var parts = new List<object>(images.Count + 1)
        {
            new { text = prompt }
        };

        foreach (var (mimeType, content) in images)
        {
            parts.Add(new
            {
                inline_data = new
                {
                    mime_type = mimeType,
                    data = Convert.ToBase64String(content)
                }
            });
        }

        return CallGeminiAndParseAsync(parts, cancellationToken);
    }

    private async Task<IReadOnlyList<GeneratedQuestionItem>> CallGeminiAndParseAsync(
        IReadOnlyList<object> parts,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey) ||
            _options.ApiKey.StartsWith("REPLACE_WITH_", StringComparison.OrdinalIgnoreCase))
        {
            throw new ExternalServiceException("Gemini API Key chưa được cấu hình trên máy chủ. Lượt sử dụng của bạn chưa bị trừ.");
        }

        var model = string.IsNullOrWhiteSpace(_options.Model) ? "gemini-2.0-flash" : _options.Model.Trim();
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";

        var payload = new
        {
            contents = new[]
            {
                new { parts }
            },
            generationConfig = new
            {
                temperature = 0.3,
                responseMimeType = "application/json"
            }
        };

        var client = _httpClientFactory.CreateClient(HttpClientName);
        client.Timeout = TimeSpan.FromSeconds(_options.TimeoutSeconds > 0 ? _options.TimeoutSeconds : 90);

        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint)
        {
            Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
        };
        request.Headers.Add("x-goog-api-key", _options.ApiKey);

        HttpResponseMessage response;
        try
        {
            response = await client.SendAsync(request, cancellationToken);
        }
        catch (TaskCanceledException)
        {
            throw new ExternalServiceException("Yêu cầu gọi AI bị quá thời gian (timeout). Lượt sử dụng của bạn không bị trừ.");
        }
        catch (HttpRequestException)
        {
            throw new ExternalServiceException("Không thể kết nối đến dịch vụ Gemini AI. Lượt sử dụng của bạn không bị trừ.");
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceException($"Dịch vụ AI trả về lỗi ({(int)response.StatusCode}). Lượt sử dụng của bạn không bị trừ.");
            }

            var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
            var rawJsonText = ExtractTextFromGeminiResponse(responseBody);
            var parsed = ParseQuestionsFromJson(rawJsonText);

            if (parsed.Count == 0)
            {
                throw new ExternalServiceException("AI không tạo được câu hỏi hợp lệ từ nội dung này. Lượt sử dụng của bạn không bị trừ.");
            }

            return parsed;
        }
    }

    private static string ExtractTextFromGeminiResponse(string responseBody)
    {
        try
        {
            using var doc = JsonDocument.Parse(responseBody);
            var candidates = doc.RootElement.GetProperty("candidates");
            if (candidates.GetArrayLength() == 0)
            {
                return string.Empty;
            }

            var parts = candidates[0].GetProperty("content").GetProperty("parts");
            var sb = new StringBuilder();
            foreach (var part in parts.EnumerateArray())
            {
                if (part.TryGetProperty("text", out var textProp))
                {
                    sb.Append(textProp.GetString());
                }
            }

            var text = sb.ToString().Trim();
            if (text.StartsWith("```", StringComparison.Ordinal))
            {
                var firstNewLine = text.IndexOf('\n');
                if (firstNewLine >= 0)
                {
                    text = text[(firstNewLine + 1)..];
                }
                if (text.EndsWith("```", StringComparison.Ordinal))
                {
                    text = text[..^3];
                }
                text = text.Trim();
            }

            return text;
        }
        catch
        {
            return string.Empty;
        }
    }

    private static IReadOnlyList<GeneratedQuestionItem> ParseQuestionsFromJson(string rawJson)
    {
        if (string.IsNullOrWhiteSpace(rawJson))
        {
            return [];
        }

        try
        {
            var rawItems = JsonSerializer.Deserialize<List<RawAiQuestion>>(rawJson, JsonOptions);
            if (rawItems is null)
            {
                return [];
            }

            var valid = new List<GeneratedQuestionItem>();
            foreach (var item in rawItems)
            {
                if (string.IsNullOrWhiteSpace(item.Content) || item.Options is null)
                {
                    continue;
                }

                var cleanedOptions = item.Options
                    .Where(o => !string.IsNullOrWhiteSpace(o))
                    .Select(o => o.Trim())
                    .ToList();

                if (cleanedOptions.Count < 2 || cleanedOptions.Count > 6)
                {
                    continue;
                }

                if (item.CorrectOptionIndex < 0 || item.CorrectOptionIndex >= cleanedOptions.Count)
                {
                    continue;
                }

                valid.Add(new GeneratedQuestionItem(
                    item.Content.Trim(),
                    cleanedOptions,
                    item.CorrectOptionIndex,
                    string.IsNullOrWhiteSpace(item.Explanation) ? null : item.Explanation.Trim()));
            }

            return valid;
        }
        catch
        {
            return [];
        }
    }

    private sealed class RawAiQuestion
    {
        public string? Content { get; set; }
        public List<string>? Options { get; set; }
        public int CorrectOptionIndex { get; set; }
        public string? Explanation { get; set; }
    }
}
