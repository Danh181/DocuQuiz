using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace DocuQuiz_BE.BLL.Common;

public static partial class SlugHelper
{
    private const string Alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

    public static string GenerateShareSlug(string title)
    {
        var baseSlug = NormalizeSlug(title);
        if (baseSlug.Length > 60)
        {
            baseSlug = baseSlug[..60].TrimEnd('-');
        }

        var suffix = GenerateRandomToken(8);
        return string.IsNullOrEmpty(baseSlug) ? suffix : $"{baseSlug}-{suffix}";
    }

    public static string GenerateRandomToken(int length)
    {
        var chars = new char[length];
        Span<byte> bytes = stackalloc byte[length];
        RandomNumberGenerator.Fill(bytes);
        for (var i = 0; i < length; i++)
        {
            chars[i] = Alphabet[bytes[i] % Alphabet.Length];
        }
        return new string(chars);
    }

    private static string NormalizeSlug(string input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return string.Empty;
        }

        var replaced = input
            .Replace('đ', 'd')
            .Replace('Đ', 'd')
            .ToLowerInvariant()
            .Normalize(NormalizationForm.FormD);

        var sb = new StringBuilder(replaced.Length);
        foreach (var ch in replaced)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(ch);
            }
        }

        var cleaned = NonAlphanumericRegex().Replace(sb.ToString().Normalize(NormalizationForm.FormC), "-");
        return MultiDashRegex().Replace(cleaned, "-").Trim('-');
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphanumericRegex();

    [GeneratedRegex("-{2,}")]
    private static partial Regex MultiDashRegex();
}
