using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using DocuQuiz_BE.BLL.Exceptions;
using UglyToad.PdfPig;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public sealed record UploadedFileData(string FileName, string ContentType, byte[] Content);

public sealed record TocChapterItem(int Index, string Title, int StartPage, int EndPage);

public sealed record TocScanData(string FileHashSha256, int PageCount, IReadOnlyList<TocChapterItem> Chapters);

public static partial class DocumentParser
{
    public const long MaxDocumentBytes = 20L * 1024 * 1024; // 20 MB
    public const long MaxImageBytes = 5L * 1024 * 1024;     // 5 MB per image
    public const int MaxImagesPerRequest = 10;
    private const int MaxPromptChars = 60_000;

    private static readonly HashSet<string> AllowedDocExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".docx"
    };

    private static readonly Dictionary<string, string> AllowedImageExtensionToMime = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp"
    };

    public static string ValidateDocumentFile(UploadedFileData file, long maxBytes = MaxDocumentBytes)
    {
        if (file.Content is null || file.Content.Length == 0)
        {
            throw new BadRequestException("File tải lên bị rỗng.");
        }

        if (file.Content.Length > maxBytes)
        {
            var maxMb = maxBytes / (1024 * 1024);
            throw new BadRequestException($"Dung lượng file vượt quá giới hạn tối đa {maxMb} MB.");
        }

        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? string.Empty;
        if (!AllowedDocExtensions.Contains(ext))
        {
            throw new BadRequestException("Chỉ hỗ trợ file định dạng .pdf hoặc .docx.");
        }

        if (ext == ".pdf" && !IsPdfMagicBytes(file.Content))
        {
            throw new BadRequestException("Nội dung file không đúng định dạng PDF hợp lệ.");
        }

        if (ext == ".docx" && !IsZipMagicBytes(file.Content))
        {
            throw new BadRequestException("Nội dung file không đúng định dạng DOCX hợp lệ.");
        }

        return ext;
    }

    public static IReadOnlyList<(string MimeType, byte[] Content)> ValidateImageFiles(IReadOnlyList<UploadedFileData> images)
    {
        if (images is null || images.Count == 0)
        {
            throw new BadRequestException("Vui lòng tải lên ít nhất 1 ảnh.");
        }

        if (images.Count > MaxImagesPerRequest)
        {
            throw new BadRequestException($"Chỉ được tải lên tối đa {MaxImagesPerRequest} ảnh mỗi lượt.");
        }

        var validated = new List<(string MimeType, byte[] Content)>(images.Count);
        for (var i = 0; i < images.Count; i++)
        {
            var img = images[i];
            if (img.Content is null || img.Content.Length == 0)
            {
                throw new BadRequestException($"Ảnh thứ {i + 1} bị rỗng.");
            }

            if (img.Content.Length > MaxImageBytes)
            {
                throw new BadRequestException($"Ảnh thứ {i + 1} ({img.FileName}) vượt quá giới hạn 5 MB.");
            }

            var ext = Path.GetExtension(img.FileName)?.ToLowerInvariant() ?? string.Empty;
            if (!AllowedImageExtensionToMime.TryGetValue(ext, out var expectedMime))
            {
                throw new BadRequestException($"Ảnh thứ {i + 1} không đúng định dạng hỗ trợ (.jpg, .jpeg, .png, .webp).");
            }

            if (!MatchesImageMagicBytes(ext, img.Content))
            {
                throw new BadRequestException($"Nội dung ảnh thứ {i + 1} ({img.FileName}) không khớp định dạng ảnh hợp lệ.");
            }

            validated.Add((expectedMime, img.Content));
        }

        return validated;
    }

    public static string ComputeSha256Hex(byte[] bytes)
        => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    public static string ExtractFullText(UploadedFileData file)
    {
        var ext = ValidateDocumentFile(file);
        var text = ext == ".pdf"
            ? ExtractPdfAllText(file.Content)
            : ExtractDocxAllText(file.Content);

        if (string.IsNullOrWhiteSpace(text))
        {
            throw new BadRequestException("Không trích xuất được nội dung chữ từ tài liệu (file có thể là ảnh scan — hãy dùng chế độ Upload Ảnh).");
        }

        return TruncateForPrompt(text);
    }

    public static TocScanData ScanToc(UploadedFileData file)
    {
        var ext = ValidateDocumentFile(file);
        var hash = ComputeSha256Hex(file.Content);

        return ext == ".pdf"
            ? ScanPdfToc(hash, file.Content)
            : ScanDocxToc(hash, file.Content);
    }

    public static string ExtractPageRangeText(UploadedFileData file, int startPage, int endPage)
    {
        var ext = ValidateDocumentFile(file);
        if (startPage < 1 || endPage < startPage)
        {
            throw new BadRequestException("Khoảng trang không hợp lệ (StartPage >= 1 và EndPage >= StartPage).");
        }

        if (endPage - startPage + 1 > 50)
        {
            throw new BadRequestException("Chỉ được chọn tối đa 50 trang mỗi lượt để đảm bảo chất lượng câu hỏi.");
        }

        var text = ext == ".pdf"
            ? ExtractPdfPageRange(file.Content, startPage, endPage)
            : ExtractDocxSectionRange(file.Content, startPage, endPage);

        if (string.IsNullOrWhiteSpace(text))
        {
            throw new BadRequestException("Khoảng trang/chương đã chọn không có nội dung văn bản.");
        }

        return TruncateForPrompt(text);
    }

    private static string ExtractPdfAllText(byte[] bytes)
    {
        try
        {
            using var document = PdfDocument.Open(bytes);
            var sb = new StringBuilder();
            foreach (var page in document.GetPages())
            {
                if (!string.IsNullOrWhiteSpace(page.Text))
                {
                    sb.AppendLine($"--- Trang {page.Number} ---");
                    sb.AppendLine(page.Text);
                }

                if (sb.Length >= MaxPromptChars)
                {
                    break;
                }
            }
            return sb.ToString();
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc file PDF. Vui lòng kiểm tra file không bị hỏng hoặc đặt mật khẩu.");
        }
    }

    private static string ExtractPdfPageRange(byte[] bytes, int startPage, int endPage)
    {
        try
        {
            using var document = PdfDocument.Open(bytes);
            if (startPage > document.NumberOfPages)
            {
                throw new BadRequestException($"Tài liệu chỉ có {document.NumberOfPages} trang, không thể đọc từ trang {startPage}.");
            }

            var actualEnd = Math.Min(endPage, document.NumberOfPages);
            var sb = new StringBuilder();
            for (var p = startPage; p <= actualEnd; p++)
            {
                var page = document.GetPage(p);
                if (!string.IsNullOrWhiteSpace(page.Text))
                {
                    sb.AppendLine($"--- Trang {p} ---");
                    sb.AppendLine(page.Text);
                }
            }
            return sb.ToString();
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc khoảng trang từ file PDF.");
        }
    }

    private static TocScanData ScanPdfToc(string hash, byte[] bytes)
    {
        try
        {
            using var document = PdfDocument.Open(bytes);
            var totalPages = document.NumberOfPages;
            if (totalPages == 0)
            {
                throw new BadRequestException("File PDF không có trang nào.");
            }

            var detected = new List<(string Title, int StartPage)>();

            for (var p = 1; p <= totalPages; p++)
            {
                var text = document.GetPage(p).Text;
                if (string.IsNullOrWhiteSpace(text))
                {
                    continue;
                }

                var lines = text.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);
                foreach (var rawLine in lines.Take(12))
                {
                    var line = rawLine.Trim();
                    if (line.Length is >= 4 and <= 120 && ChapterHeadingRegex().IsMatch(line))
                    {
                        if (detected.Count == 0 || detected[^1].StartPage != p)
                        {
                            detected.Add((line, p));
                        }
                        break;
                    }
                }
            }

            var chapters = BuildChaptersFromDetected(detected, totalPages);
            return new TocScanData(hash, totalPages, chapters);
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể quét mục lục từ file PDF.");
        }
    }

    private static string ExtractDocxAllText(byte[] bytes)
    {
        var sections = SplitDocxIntoSections(bytes);
        var sb = new StringBuilder();
        foreach (var (_, text) in sections)
        {
            sb.AppendLine(text);
            if (sb.Length >= MaxPromptChars)
            {
                break;
            }
        }
        return sb.ToString();
    }

    private static string ExtractDocxSectionRange(byte[] bytes, int startPage, int endPage)
    {
        var sections = SplitDocxIntoSections(bytes);
        if (startPage > sections.Count)
        {
            throw new BadRequestException($"Tài liệu DOCX chỉ có {sections.Count} phần/trang, không thể đọc từ phần {startPage}.");
        }

        var actualEnd = Math.Min(endPage, sections.Count);
        var sb = new StringBuilder();
        for (var i = startPage - 1; i < actualEnd; i++)
        {
            sb.AppendLine($"--- Phần {i + 1}: {sections[i].Title} ---");
            sb.AppendLine(sections[i].Content);
        }
        return sb.ToString();
    }

    private static TocScanData ScanDocxToc(string hash, byte[] bytes)
    {
        var sections = SplitDocxIntoSections(bytes);
        if (sections.Count == 0)
        {
            throw new BadRequestException("File DOCX không có nội dung văn bản.");
        }

        var chapters = sections
            .Select((s, idx) => new TocChapterItem(idx + 1, s.Title, idx + 1, idx + 1))
            .ToList();

        return new TocScanData(hash, sections.Count, chapters);
    }

    private static List<(string Title, string Content)> SplitDocxIntoSections(byte[] bytes)
    {
        try
        {
            using var ms = new MemoryStream(bytes, writable: false);
            using var doc = WordprocessingDocument.Open(ms, false);
            var body = doc.MainDocumentPart?.Document?.Body;
            if (body is null)
            {
                return [];
            }

            var sections = new List<(string Title, string Content)>();
            var currentTitle = "Phần 1";
            var currentBuffer = new StringBuilder();
            const int maxCharsPerVirtualPage = 3500;

            foreach (var para in body.Elements<Paragraph>())
            {
                var text = para.InnerText?.Trim();
                if (string.IsNullOrWhiteSpace(text))
                {
                    continue;
                }

                var styleId = para.ParagraphProperties?.ParagraphStyleId?.Val?.Value ?? string.Empty;
                var isHeading = styleId.StartsWith("Heading", StringComparison.OrdinalIgnoreCase)
                    || (text.Length is >= 4 and <= 120 && ChapterHeadingRegex().IsMatch(text));

                if (isHeading && currentBuffer.Length > 0)
                {
                    sections.Add((currentTitle, currentBuffer.ToString().Trim()));
                    currentBuffer.Clear();
                    currentTitle = text.Length > 100 ? text[..100] : text;
                }
                else if (isHeading && sections.Count == 0 && currentBuffer.Length == 0)
                {
                    currentTitle = text.Length > 100 ? text[..100] : text;
                }

                currentBuffer.AppendLine(text);

                if (currentBuffer.Length >= maxCharsPerVirtualPage)
                {
                    sections.Add((currentTitle, currentBuffer.ToString().Trim()));
                    currentBuffer.Clear();
                    currentTitle = $"Phần {sections.Count + 1}";
                }
            }

            if (currentBuffer.Length > 0)
            {
                sections.Add((currentTitle, currentBuffer.ToString().Trim()));
            }

            return sections;
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc file DOCX. Vui lòng kiểm tra file không bị hỏng.");
        }
    }

    private static List<TocChapterItem> BuildChaptersFromDetected(List<(string Title, int StartPage)> detected, int totalPages)
    {
        var chapters = new List<TocChapterItem>();

        if (detected.Count == 0)
        {
            const int chunkSize = 10;
            var idx = 1;
            for (var start = 1; start <= totalPages; start += chunkSize)
            {
                var end = Math.Min(start + chunkSize - 1, totalPages);
                chapters.Add(new TocChapterItem(idx, $"Phần {idx} (Trang {start} - {end})", start, end));
                idx++;
            }
            return chapters;
        }

        if (detected[0].StartPage > 1)
        {
            chapters.Add(new TocChapterItem(1, $"Mở đầu (Trang 1 - {detected[0].StartPage - 1})", 1, detected[0].StartPage - 1));
        }

        for (var i = 0; i < detected.Count; i++)
        {
            var start = detected[i].StartPage;
            var end = i + 1 < detected.Count ? Math.Max(start, detected[i + 1].StartPage - 1) : totalPages;
            chapters.Add(new TocChapterItem(chapters.Count + 1, detected[i].Title, start, end));
        }

        return chapters;
    }

    private static string TruncateForPrompt(string text)
        => text.Length <= MaxPromptChars ? text : text[..MaxPromptChars];

    private static bool IsPdfMagicBytes(byte[] bytes)
        => bytes.Length >= 4 && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46; // %PDF

    private static bool IsZipMagicBytes(byte[] bytes)
        => bytes.Length >= 4 && bytes[0] == 0x50 && bytes[1] == 0x4B && bytes[2] == 0x03 && bytes[3] == 0x04; // PK..

    private static bool MatchesImageMagicBytes(string ext, byte[] bytes)
    {
        if (bytes.Length < 12)
        {
            return false;
        }

        return ext switch
        {
            ".jpg" or ".jpeg" => bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            ".png" => bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
            ".webp" => bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46
                       && bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50,
            _ => false
        };
    }

    [GeneratedRegex(@"^(chương|chuong|chapter|phần|phan|part|bài|bai|unit|module|section|mục)\s+[0-9ivxlcdm]+[\s.:\-]*", RegexOptions.IgnoreCase)]
    private static partial Regex ChapterHeadingRegex();
}
