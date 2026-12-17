using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public static class VnPayLibrary
{
    public static string BuildPaymentUrl(
        string baseUrl,
        string hashSecret,
        IDictionary<string, string> parameters)
    {
        var sorted = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var (key, value) in parameters)
        {
            if (!string.IsNullOrEmpty(key) && !string.IsNullOrEmpty(value))
            {
                sorted[key] = value;
            }
        }

        var queryString = BuildEncodedQueryString(sorted);
        var secureHash = ComputeHmacSha512(hashSecret, queryString);

        var separator = baseUrl.Contains('?') ? "&" : "?";
        return $"{baseUrl}{separator}{queryString}&vnp_SecureHash={secureHash}";
    }

    public static bool ValidateSignature(
        IReadOnlyDictionary<string, string> queryParams,
        string hashSecret,
        string incomingSecureHash)
    {
        if (string.IsNullOrWhiteSpace(hashSecret) || string.IsNullOrWhiteSpace(incomingSecureHash))
        {
            return false;
        }

        var sorted = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var (key, value) in queryParams)
        {
            if (string.IsNullOrEmpty(key) || string.IsNullOrEmpty(value))
            {
                continue;
            }

            if (!key.StartsWith("vnp_", StringComparison.Ordinal))
            {
                continue;
            }

            if (key.Equals("vnp_SecureHash", StringComparison.Ordinal) ||
                key.Equals("vnp_SecureHashType", StringComparison.Ordinal))
            {
                continue;
            }

            sorted[key] = value;
        }

        var rawData = BuildEncodedQueryString(sorted);
        var expectedHash = ComputeHmacSha512(hashSecret, rawData);

        var expectedBytes = Encoding.UTF8.GetBytes(expectedHash);
        var incomingBytes = Encoding.UTF8.GetBytes(incomingSecureHash.Trim().ToLowerInvariant());

        return expectedBytes.Length == incomingBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, incomingBytes);
    }

    public static string ComputeHmacSha512(string secretKey, string inputData)
    {
        var keyBytes = Encoding.UTF8.GetBytes(secretKey);
        var inputBytes = Encoding.UTF8.GetBytes(inputData);
        using var hmac = new HMACSHA512(keyBytes);
        var hashBytes = hmac.ComputeHash(inputBytes);
        return Convert.ToHexString(hashBytes).ToLowerInvariant();
    }

    private static string BuildEncodedQueryString(SortedDictionary<string, string> sorted)
    {
        var sb = new StringBuilder();
        foreach (var (key, value) in sorted)
        {
            if (sb.Length > 0)
            {
                sb.Append('&');
            }

            sb.Append(WebUtility.UrlEncode(key));
            sb.Append('=');
            sb.Append(WebUtility.UrlEncode(value));
        }

        return sb.ToString();
    }
}
