using System.Text.RegularExpressions;
using DocuQuiz_BE.BLL.Exceptions;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public static partial class ContentModerationHelper
{
    private static readonly string[] BannedPhrases =
    [
        "cá độ bóng đá",
        "nhà cái uy tín",
        "tài xỉu online",
        "nổ hũ đổi thưởng",
        "sex video",
        "porn"
    ];

    public static void ValidatePublicContent(string title, string? description)
    {
        var combined = $"{title} {description}".ToLowerInvariant();
        foreach (var phrase in BannedPhrases)
        {
            if (combined.Contains(phrase, StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException("Nội dung chứa từ khóa không phù hợp để đăng công khai trên Explore.");
            }
        }

        if (SuspiciousSpamLinkRegex().IsMatch(combined))
        {
            throw new BadRequestException("Không được chèn liên kết quảng cáo/spam trong tiêu đề hoặc mô tả bộ đề công khai.");
        }
    }

    [GeneratedRegex(@"(https?://\S+\.(xyz|top|club|bet|casino))", RegexOptions.IgnoreCase)]
    private static partial Regex SuspiciousSpamLinkRegex();
}
