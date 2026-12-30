using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using DocuQuiz_BE.BLL.Exceptions;
using PdfSharp.Pdf;
using PdfSharp.Pdf.IO;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Outline;
using PdfPigDocument = UglyToad.PdfPig.PdfDocument;
using SharpPdfDocument = PdfSharp.Pdf.PdfDocument;

namespace DocuQuiz_BE.BLL.Services.Helpers;

public enum DocumentContentKind
{
    TextBased,
    ScannedPdf,
    ImageOnlyDocx
}

public sealed record UploadedFileData(string FileName, string ContentType, byte[] Content);

public sealed record TocSectionItem(string Title, int StartPage, int EndPage);

public sealed record TocChapterItem(
    int Index,
    string Title,
    int StartPage,
    int EndPage,
    IReadOnlyList<TocSectionItem>? Sections = null);

public sealed record ExtractedDocumentContent(
    DocumentContentKind Kind,
    string? Text,
    byte[]? PdfBytes,
    IReadOnlyList<(string MimeType, byte[] Content)>? Images,
    int StartPage,
    int EndPage,
    int TotalPages);

public sealed record TocProbeResult(
    string FileHashSha256,
    int PageCount,
    DocumentContentKind DocumentKind,
    IReadOnlyList<TocChapterItem>? DirectChapters,
    string? TocPagesText,
    string? OffsetHintText,
    byte[]? ProbePdfBytes,
    IReadOnlyList<int>? ProbePdfOriginalPages,
    IReadOnlyList<(string MimeType, byte[] Content)>? ProbeImages,
    IReadOnlyList<TocChapterItem>? FallbackTextChapters);

public static partial class DocumentParser
{
    public const long MaxDocumentBytes = 30L * 1024 * 1024;    // 30 MB upload limit
    public const long MaxImageBytes = 5L * 1024 * 1024;        // 5 MB per image
    public const long MaxGeminiInlineBytes = 18L * 1024 * 1024; // 18 MB safe cap under Gemini 20 MB inline limit
    public const long MaxTocProbeBytes = 14L * 1024 * 1024;    // 14 MB cap for TOC probe mini-PDF
    public const int MaxImagesPerRequest = 10;
    public const int MaxRawDocPageSpan = 200;
    public const int MaxPagesPerAiBatch = 40;
    public const int MaxPdfTotalPages = 1000;
    private const long MaxDocxUncompressedBytes = 100L * 1024 * 1024; // 100 MB Zip Bomb cap
    private const int MaxDocxZipEntries = 2000;
    private const double MaxDocxCompressionRatio = 100.0;
    private const int MaxPromptChars = 60_000;
    private const int MinAvgLettersForTextPdf = 80;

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

        if (ext == ".pdf")
        {
            if (!IsPdfMagicBytes(file.Content))
            {
                throw new BadRequestException("Nội dung file không đúng định dạng PDF hợp lệ.");
            }

            ValidatePdfPageCountLimit(file.Content);
        }

        if (ext == ".docx")
        {
            if (!IsZipMagicBytes(file.Content))
            {
                throw new BadRequestException("Nội dung file không đúng định dạng DOCX hợp lệ.");
            }

            ValidateDocxZipSafety(file.Content);
        }

        return ext;
    }

    private static void ValidateDocxZipSafety(byte[] docxBytes)
    {
        try
        {
            using var ms = new MemoryStream(docxBytes, writable: false);
            using var archive = new ZipArchive(ms, ZipArchiveMode.Read, leaveOpen: false);

            if (archive.Entries.Count == 0)
            {
                throw new BadRequestException("File DOCX không hợp lệ hoặc rỗng.");
            }

            if (archive.Entries.Count > MaxDocxZipEntries)
            {
                throw new BadRequestException("File DOCX chứa quá nhiều thành phần bên trong và không được chấp nhận.");
            }

            long totalUncompressed = 0;
            foreach (var entry in archive.Entries)
            {
                if (entry.Length < 0)
                {
                    throw new BadRequestException("File DOCX có kích thước thành phần không hợp lệ.");
                }

                totalUncompressed += entry.Length;
                if (totalUncompressed > MaxDocxUncompressedBytes)
                {
                    throw new BadRequestException("File DOCX sau giải nén vượt quá giới hạn an toàn (100 MB).");
                }
            }

            if (totalUncompressed > 5L * 1024 * 1024 && docxBytes.Length > 0)
            {
                var ratio = totalUncompressed / (double)docxBytes.Length;
                if (ratio > MaxDocxCompressionRatio)
                {
                    throw new BadRequestException("File DOCX có tỷ lệ nén bất thường và bị từ chối vì lý do bảo mật.");
                }
            }
        }
        catch (AppException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new BadRequestException("File DOCX bị hỏng hoặc không đúng cấu trúc hợp lệ.");
        }
    }

    private static void ValidatePdfPageCountLimit(byte[] pdfBytes)
    {
        try
        {
            using var doc = PdfPigDocument.Open(pdfBytes);
            if (doc.NumberOfPages <= 0)
            {
                throw new BadRequestException("File PDF không có trang nào.");
            }

            if (doc.NumberOfPages > MaxPdfTotalPages)
            {
                throw new BadRequestException($"File PDF có {doc.NumberOfPages} trang, vượt quá giới hạn tối đa {MaxPdfTotalPages} trang.");
            }
        }
        catch (AppException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new BadRequestException("File PDF bị hỏng, có mật khẩu bảo vệ hoặc không thể đọc được.");
        }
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

    // =========================================================================
    // CASE DETECTION + FULL / PAGE-RANGE EXTRACTION (2 CASES: TEXT vs SCAN)
    // =========================================================================

    public static ExtractedDocumentContent ExtractFullContent(UploadedFileData file)
    {
        var ext = ValidateDocumentFile(file);
        return ext == ".pdf"
            ? ExtractPdfFullContent(file.Content)
            : ExtractDocxFullContent(file.Content);
    }

    public static ExtractedDocumentContent ExtractPageRangeContent(UploadedFileData file, int startPage, int endPage)
    {
        var ext = ValidateDocumentFile(file);
        if (startPage < 1 || endPage < startPage)
        {
            throw new BadRequestException("Khoảng trang không hợp lệ (StartPage >= 1 và EndPage >= StartPage).");
        }

        if (endPage - startPage + 1 > MaxRawDocPageSpan)
        {
            throw new BadRequestException($"Chỉ được chọn tối đa {MaxRawDocPageSpan} trang mỗi lượt để đảm bảo chất lượng câu hỏi.");
        }

        return ext == ".pdf"
            ? ExtractPdfPageRangeContent(file.Content, startPage, endPage)
            : ExtractDocxSectionRangeContent(file.Content, startPage, endPage);
    }

    public static IReadOnlyList<ExtractedDocumentContent> ExtractPageRangeBatches(
        UploadedFileData file,
        int startPage,
        int endPage,
        int desiredQuestionBatchCount)
    {
        var ext = ValidateDocumentFile(file);
        if (startPage < 1 || endPage < startPage)
        {
            throw new BadRequestException("Khoảng trang không hợp lệ (StartPage >= 1 và EndPage >= StartPage).");
        }

        if (endPage - startPage + 1 > MaxRawDocPageSpan)
        {
            throw new BadRequestException($"Chỉ được chọn tối đa {MaxRawDocPageSpan} trang mỗi lượt để đảm bảo chất lượng câu hỏi.");
        }

        if (ext == ".docx")
        {
            var singleDocx = ExtractDocxSectionRangeContent(file.Content, startPage, endPage);
            if (singleDocx.Kind != DocumentContentKind.TextBased || desiredQuestionBatchCount <= 1)
            {
                return [singleDocx];
            }

            var docxSpan = singleDocx.EndPage - singleDocx.StartPage + 1;
            var docxBatches = Math.Min(desiredQuestionBatchCount, Math.Max(1, docxSpan));
            if (docxBatches <= 1)
            {
                return [singleDocx];
            }

            return SplitRangeEvenly(singleDocx.StartPage, singleDocx.EndPage, docxBatches)
                .Select(r => ExtractDocxSectionRangeContent(file.Content, r.Start, r.End))
                .ToList();
        }

        // PDF: determine actual page bounds and split into safe <= 40-page & <= 18 MB batches
        int totalPages;
        using (var doc = PdfPigDocument.Open(file.Content))
        {
            totalPages = doc.NumberOfPages;
        }

        if (totalPages == 0)
        {
            throw new BadRequestException("File PDF không có trang nào.");
        }

        if (startPage > totalPages)
        {
            throw new BadRequestException($"Tài liệu chỉ có {totalPages} trang, không thể đọc từ trang {startPage}.");
        }

        var actualEnd = Math.Min(endPage, totalPages);
        var span = actualEnd - startPage + 1;
        var minBatchesForPageLimit = (int)Math.Ceiling(span / (double)MaxPagesPerAiBatch);
        var targetBatches = Math.Min(span, Math.Max(1, Math.Max(desiredQuestionBatchCount, minBatchesForPageLimit)));

        var initialRanges = SplitRangeEvenly(startPage, actualEnd, targetBatches);
        var result = new List<ExtractedDocumentContent>(initialRanges.Count);

        foreach (var (s, e) in initialRanges)
        {
            CollectSafePdfRangeBatches(file.Content, s, e, result);
        }

        return result;
    }

    public static IReadOnlyList<ExtractedDocumentContent> ExtractFullContentBatches(
        UploadedFileData file,
        int maxQuestions)
    {
        var ext = ValidateDocumentFile(file);
        var desiredBatches = Math.Max(1, (int)Math.Ceiling(maxQuestions / 35.0));

        if (ext == ".docx")
        {
            var fullDocx = ExtractDocxFullContent(file.Content);
            if (fullDocx.Kind != DocumentContentKind.TextBased || desiredBatches <= 1 || fullDocx.TotalPages <= 1)
            {
                return [fullDocx];
            }

            var batchCount = Math.Min(desiredBatches, fullDocx.TotalPages);
            return SplitRangeEvenly(1, fullDocx.TotalPages, batchCount)
                .Select(r => ExtractDocxSectionRangeContent(file.Content, r.Start, r.End))
                .ToList();
        }

        int totalPages;
        using (var doc = PdfPigDocument.Open(file.Content))
        {
            totalPages = doc.NumberOfPages;
        }

        if (totalPages == 0)
        {
            throw new BadRequestException("File PDF không có trang nào.");
        }

        var cappedEnd = Math.Min(totalPages, MaxRawDocPageSpan);
        return ExtractPageRangeBatches(file, 1, cappedEnd, desiredBatches);
    }

    private static void CollectSafePdfRangeBatches(
        byte[] pdfBytes,
        int startPage,
        int endPage,
        List<ExtractedDocumentContent> collector)
    {
        try
        {
            collector.Add(ExtractPdfPageRangeContent(pdfBytes, startPage, endPage));
        }
        catch (BadRequestException ex) when (
            endPage > startPage &&
            ex.Message.Contains("18 MB", StringComparison.OrdinalIgnoreCase))
        {
            // Automatically split oversized high-DPI scanned page slices in half until safely <= 18 MB
            var mid = startPage + (endPage - startPage) / 2;
            CollectSafePdfRangeBatches(pdfBytes, startPage, mid, collector);
            CollectSafePdfRangeBatches(pdfBytes, mid + 1, endPage, collector);
        }
    }

    private static List<(int Start, int End)> SplitRangeEvenly(int start, int end, int batchCount)
    {
        var total = end - start + 1;
        var count = Math.Clamp(batchCount, 1, total);
        var baseSize = total / count;
        var remainder = total % count;

        var ranges = new List<(int Start, int End)>(count);
        var current = start;
        for (var i = 0; i < count; i++)
        {
            var size = baseSize + (i < remainder ? 1 : 0);
            var rangeEnd = current + size - 1;
            ranges.Add((current, rangeEnd));
            current = rangeEnd + 1;
        }
        return ranges;
    }

    // =========================================================================
    // 3-TIER TOC PROBE (BOOKMARKS -> TOC PAGES -> CHAPTER + SECTION HEADINGS)
    // =========================================================================

    public static TocProbeResult PrepareTocProbe(UploadedFileData file)
    {
        var ext = ValidateDocumentFile(file);
        var hash = ComputeSha256Hex(file.Content);

        return ext == ".pdf"
            ? PreparePdfTocProbe(hash, file.Content)
            : PrepareDocxTocProbe(hash, file.Content);
    }

    private static ExtractedDocumentContent ExtractPdfFullContent(byte[] bytes)
    {
        try
        {
            using var document = PdfPigDocument.Open(bytes);
            var totalPages = document.NumberOfPages;
            if (totalPages == 0)
            {
                throw new BadRequestException("File PDF không có trang nào.");
            }

            var kind = DetectPdfKind(document, 1, totalPages);
            if (kind == DocumentContentKind.TextBased)
            {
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

                var text = sb.ToString();
                if (CountLetters(text) >= 40)
                {
                    return new ExtractedDocumentContent(
                        DocumentContentKind.TextBased,
                        TruncateForPrompt(text),
                        null,
                        null,
                        1,
                        totalPages,
                        totalPages);
                }
            }

            // Case 2: Scanned PDF -> slice (or send directly if under cap) to Gemini multimodal
            var maxPagesForFullScan = Math.Min(totalPages, 30);
            var pageList = Enumerable.Range(1, maxPagesForFullScan).ToList();
            return BuildScannedPdfExtraction(bytes, document, pageList, 1, maxPagesForFullScan, totalPages);
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc file PDF. Vui lòng kiểm tra file không bị hỏng hoặc đặt mật khẩu.");
        }
    }

    private static ExtractedDocumentContent ExtractPdfPageRangeContent(byte[] bytes, int startPage, int endPage)
    {
        try
        {
            using var document = PdfPigDocument.Open(bytes);
            var totalPages = document.NumberOfPages;
            if (totalPages == 0)
            {
                throw new BadRequestException("File PDF không có trang nào.");
            }

            if (startPage > totalPages)
            {
                throw new BadRequestException($"Tài liệu chỉ có {totalPages} trang, không thể đọc từ trang {startPage}.");
            }

            var actualEnd = Math.Min(endPage, totalPages);

            // Step 0: Detect whether the selected range is Text-based or Scanned image pages
            var kind = DetectPdfKind(document, startPage, actualEnd);
            if (kind == DocumentContentKind.TextBased)
            {
                var sb = new StringBuilder();
                for (var p = startPage; p <= actualEnd; p++)
                {
                    var pageText = document.GetPage(p).Text;
                    if (!string.IsNullOrWhiteSpace(pageText))
                    {
                        sb.AppendLine($"--- Trang {p} ---");
                        sb.AppendLine(pageText);
                    }
                }

                var text = sb.ToString();
                if (CountLetters(text) >= 40)
                {
                    return new ExtractedDocumentContent(
                        DocumentContentKind.TextBased,
                        TruncateForPrompt(text),
                        null,
                        null,
                        startPage,
                        actualEnd,
                        totalPages);
                }
            }

            // Case 2: Scanned PDF -> slice exact [startPage..actualEnd] into mini-PDF on RAM
            var pageList = Enumerable.Range(startPage, actualEnd - startPage + 1).ToList();
            return BuildScannedPdfExtraction(bytes, document, pageList, startPage, actualEnd, totalPages);
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc khoảng trang từ file PDF.");
        }
    }

    private static ExtractedDocumentContent BuildScannedPdfExtraction(
        byte[] fullPdfBytes,
        PdfPigDocument pigDoc,
        IReadOnlyList<int> pageNumbers,
        int startPage,
        int endPage,
        int totalPages)
    {
        var slicedBytes = TrySlicePdfPages(fullPdfBytes, pageNumbers);
        if (slicedBytes is not null)
        {
            if (slicedBytes.Length > MaxGeminiInlineBytes)
            {
                throw new BadRequestException(
                    $"Khoảng trang scan đã chọn ({startPage}–{endPage}) có dung lượng vượt quá 18 MB sau khi tách. Vui lòng chọn khoảng trang ngắn hơn (khoảng 10–20 trang/lượt).");
            }

            return new ExtractedDocumentContent(
                DocumentContentKind.ScannedPdf,
                null,
                slicedBytes,
                null,
                startPage,
                endPage,
                totalPages);
        }

        // Fallback if PDFsharp cannot slice a quirky PDF: extract embedded page images via PdfPig
        var images = ExtractEmbeddedImagesFromPdfPages(pigDoc, pageNumbers, maxImages: 15);
        if (images.Count == 0)
        {
            throw new BadRequestException("Không thể trích xuất nội dung chữ hay hình ảnh từ khoảng trang PDF đã chọn.");
        }

        return new ExtractedDocumentContent(
            DocumentContentKind.ScannedPdf,
            null,
            null,
            images,
            startPage,
            endPage,
            totalPages);
    }

    private static TocProbeResult PreparePdfTocProbe(string hash, byte[] bytes)
    {
        try
        {
            using var document = PdfPigDocument.Open(bytes);
            var totalPages = document.NumberOfPages;
            if (totalPages == 0)
            {
                throw new BadRequestException("File PDF không có trang nào.");
            }

            var kind = DetectPdfKind(document, 1, totalPages);

            // Tier 1: Embedded PDF Bookmarks / Outlines
            var bookmarkChapters = TryExtractPdfBookmarks(document, totalPages);
            if (bookmarkChapters is { Count: >= 2 })
            {
                return new TocProbeResult(
                    hash,
                    totalPages,
                    kind,
                    DirectChapters: bookmarkChapters,
                    TocPagesText: null,
                    OffsetHintText: null,
                    ProbePdfBytes: null,
                    ProbePdfOriginalPages: null,
                    ProbeImages: null,
                    FallbackTextChapters: null);
            }

            if (kind == DocumentContentKind.TextBased)
            {
                // Tier 2 (Text): Look for explicit MỤC LỤC / TABLE OF CONTENTS in front 20 & back 12 pages
                var (tocPagesText, offsetHintText) = ExtractExplicitTocPagesFromTextPdf(document, totalPages);

                // Tier 3 (Text): Scan all pages for Chapters + Major Sections (skipping cover/intro)
                var fallbackChapters = ScanTextPdfChaptersAndSections(document, totalPages);

                return new TocProbeResult(
                    hash,
                    totalPages,
                    DocumentContentKind.TextBased,
                    DirectChapters: null,
                    TocPagesText: tocPagesText,
                    OffsetHintText: offsetHintText,
                    ProbePdfBytes: null,
                    ProbePdfOriginalPages: null,
                    ProbeImages: null,
                    FallbackTextChapters: fallbackChapters);
            }

            // Tier 2/3 (Scanned PDF): Slice front pages + back pages (Vietnamese textbooks often put MỤC LỤC at the end!)
            var probePages = BuildScannedTocProbePageList(totalPages);
            var probePdfBytes = TrySlicePdfPagesUnderLimit(bytes, ref probePages, MaxTocProbeBytes);
            IReadOnlyList<(string MimeType, byte[] Content)>? probeImages = null;

            if (probePdfBytes is null)
            {
                probeImages = ExtractEmbeddedImagesFromPdfPages(document, probePages, maxImages: 14);
            }

            return new TocProbeResult(
                hash,
                totalPages,
                DocumentContentKind.ScannedPdf,
                DirectChapters: null,
                TocPagesText: null,
                OffsetHintText: null,
                ProbePdfBytes: probePdfBytes,
                ProbePdfOriginalPages: probePages,
                ProbeImages: probeImages,
                FallbackTextChapters: BuildEvenChunks(totalPages));
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể quét mục lục từ file PDF.");
        }
    }

    private static DocumentContentKind DetectPdfKind(PdfPigDocument document, int startPage, int endPage)
    {
        var count = endPage - startPage + 1;
        var samplePages = new List<int>();

        if (count <= 8)
        {
            for (var p = startPage; p <= endPage; p++)
            {
                samplePages.Add(p);
            }
        }
        else
        {
            // Sample 8 evenly spaced pages inside the range (avoiding only page 1 cover)
            var effectiveStart = startPage == 1 && endPage >= 4 ? 2 : startPage;
            var step = Math.Max(1, (endPage - effectiveStart) / 7);
            for (var p = effectiveStart; p <= endPage && samplePages.Count < 8; p += step)
            {
                samplePages.Add(p);
            }
        }

        var totalLetters = 0;
        var pagesWithRealText = 0;
        foreach (var p in samplePages)
        {
            var letters = CountLetters(document.GetPage(p).Text);
            totalLetters += letters;
            if (letters >= 60)
            {
                pagesWithRealText++;
            }
        }

        var avgLetters = samplePages.Count > 0 ? totalLetters / (double)samplePages.Count : 0;
        return avgLetters >= MinAvgLettersForTextPdf || pagesWithRealText >= Math.Ceiling(samplePages.Count * 0.4)
            ? DocumentContentKind.TextBased
            : DocumentContentKind.ScannedPdf;
    }

    private static List<TocChapterItem>? TryExtractPdfBookmarks(PdfPigDocument document, int totalPages)
    {
        if (!document.TryGetBookmarks(out var bookmarks) || bookmarks.Roots.Count == 0)
        {
            return null;
        }

        var chapters = new List<(string Title, int StartPage, List<(string Title, int StartPage)> Sections)>();

        void CollectRoots(IReadOnlyList<BookmarkNode> nodes)
        {
            foreach (var node in nodes)
            {
                if (node is DocumentBookmarkNode docNode && docNode.PageNumber >= 1 && docNode.PageNumber <= totalPages)
                {
                    var title = CleanTitle(docNode.Title);
                    if (string.IsNullOrWhiteSpace(title) || IsSkippableFrontOrBackMatter(title))
                    {
                        continue;
                    }

                    var sections = new List<(string Title, int StartPage)>();
                    foreach (var child in docNode.Children)
                    {
                        if (child is DocumentBookmarkNode childDoc &&
                            childDoc.PageNumber >= docNode.PageNumber &&
                            childDoc.PageNumber <= totalPages)
                        {
                            var childTitle = CleanTitle(childDoc.Title);
                            if (!string.IsNullOrWhiteSpace(childTitle) && !IsSkippableFrontOrBackMatter(childTitle))
                            {
                                sections.Add((childTitle, childDoc.PageNumber));
                            }
                        }
                    }

                    chapters.Add((title, docNode.PageNumber, sections));
                }
            }
        }

        CollectRoots(bookmarks.Roots);

        // If the book wraps all chapters under a single root bookmark (e.g. the book title), unwrap one level
        if (chapters.Count == 1 && bookmarks.Roots[0].Children.Count >= 2)
        {
            chapters.Clear();
            CollectRoots(bookmarks.Roots[0].Children);
        }

        if (chapters.Count < 2)
        {
            return null;
        }

        var ordered = chapters
            .OrderBy(c => c.StartPage)
            .ToList();

        var result = new List<TocChapterItem>(ordered.Count);
        for (var i = 0; i < ordered.Count; i++)
        {
            var start = ordered[i].StartPage;
            var end = i + 1 < ordered.Count ? Math.Max(start, ordered[i + 1].StartPage - 1) : totalPages;

            var sectionItems = BuildSectionRanges(ordered[i].Sections, start, end);
            result.Add(new TocChapterItem(i + 1, ordered[i].Title, start, end, sectionItems));
        }

        return result;
    }

    private static (string? TocPagesText, string? OffsetHintText) ExtractExplicitTocPagesFromTextPdf(
        PdfPigDocument document,
        int totalPages)
    {
        var candidateIndices = new HashSet<int>();
        for (var p = 1; p <= Math.Min(20, totalPages); p++)
        {
            candidateIndices.Add(p);
        }
        for (var p = Math.Max(1, totalPages - 11); p <= totalPages; p++)
        {
            candidateIndices.Add(p);
        }

        var tocStartPage = -1;
        foreach (var p in candidateIndices.OrderBy(x => x))
        {
            var text = document.GetPage(p).Text;
            if (string.IsNullOrWhiteSpace(text))
            {
                continue;
            }

            var firstLines = string.Join('\n', text.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries).Take(8));
            if (TocHeaderRegex().IsMatch(firstLines))
            {
                tocStartPage = p;
                break;
            }
        }

        if (tocStartPage < 0)
        {
            return (null, null);
        }

        var tocSb = new StringBuilder();
        var maxTocEnd = Math.Min(totalPages, tocStartPage + 6);
        for (var p = tocStartPage; p <= maxTocEnd; p++)
        {
            var text = document.GetPage(p).Text;
            if (string.IsNullOrWhiteSpace(text))
            {
                continue;
            }

            // Stop if we left the TOC pages into normal prose
            if (p > tocStartPage && !LooksLikeTocContinuation(text))
            {
                break;
            }

            tocSb.AppendLine($"--- Trang PDF {p} ---");
            tocSb.AppendLine(text);
        }

        // Gather printed-vs-PDF page hints from first 15 pages so Gemini can align printed page numbers with real PDF pages
        var hintSb = new StringBuilder();
        for (var p = 1; p <= Math.Min(15, totalPages); p++)
        {
            var text = document.GetPage(p).Text;
            if (string.IsNullOrWhiteSpace(text))
            {
                continue;
            }

            var lines = text.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);
            var preview = string.Join(" | ", lines.Take(3).Concat(lines.TakeLast(2)).Distinct());
            if (preview.Length > 200)
            {
                preview = preview[..200];
            }
            hintSb.AppendLine($"PDF trang {p}: {preview}");
        }

        return (tocSb.ToString(), hintSb.ToString());
    }

    private static List<TocChapterItem> ScanTextPdfChaptersAndSections(PdfPigDocument document, int totalPages)
    {
        var detectedChapters = new List<(string Title, int StartPage, List<(string Title, int StartPage)> Sections)>();

        for (var p = 1; p <= totalPages; p++)
        {
            var text = document.GetPage(p).Text;
            if (string.IsNullOrWhiteSpace(text))
            {
                continue;
            }

            var lines = text
                .Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries)
                .Select(l => l.Trim())
                .Where(l => l.Length >= 3)
                .ToList();

            if (lines.Count == 0)
            {
                continue;
            }

            // Skip TOC pages themselves when scanning body chapters
            var headPreview = string.Join('\n', lines.Take(4));
            if (TocHeaderRegex().IsMatch(headPreview))
            {
                continue;
            }

            // Look for chapter heading near the top of the page
            var chapterLineIdx = -1;
            string? chapterTitle = null;
            for (var i = 0; i < Math.Min(lines.Count, 8); i++)
            {
                var line = lines[i];
                if (line.Length <= 120 && ChapterHeadingRegex().IsMatch(line) && !IsSkippableFrontOrBackMatter(line))
                {
                    chapterLineIdx = i;
                    chapterTitle = line;
                    // If the chapter line is just "CHƯƠNG 1" or "CHƯƠNG MỞ ĐẦU", merge the next subtitle line
                    if (line.Length <= 24 && i + 1 < lines.Count && lines[i + 1].Length is >= 4 and <= 120 && !SectionHeadingRegex().IsMatch(lines[i + 1]))
                    {
                        chapterTitle = $"{line}: {lines[i + 1]}";
                    }
                    break;
                }
            }

            if (chapterTitle is not null)
            {
                if (detectedChapters.Count == 0 || detectedChapters[^1].StartPage != p)
                {
                    detectedChapters.Add((CleanTitle(chapterTitle), p, new List<(string, int)>()));
                }
            }

            // Detect major sections inside the current chapter (e.g., "I. ĐỐI TƯỢNG NGHIÊN CỨU", "1. Khái niệm...")
            if (detectedChapters.Count > 0)
            {
                var currentSections = detectedChapters[^1].Sections;
                for (var i = 0; i < lines.Count; i++)
                {
                    if (i == chapterLineIdx)
                    {
                        continue;
                    }

                    var line = lines[i];
                    if (line.Length is >= 5 and <= 120 &&
                        SectionHeadingRegex().IsMatch(line) &&
                        !IsSkippableFrontOrBackMatter(line) &&
                        currentSections.Count < 15)
                    {
                        var cleaned = CleanTitle(line);
                        if (!currentSections.Any(s => s.Title.Equals(cleaned, StringComparison.OrdinalIgnoreCase)))
                        {
                            currentSections.Add((cleaned, p));
                        }
                    }
                }
            }
        }

        if (detectedChapters.Count == 0)
        {
            return BuildEvenChunks(totalPages);
        }

        // Notice: We intentionally do NOT add a fake "Mở đầu (Trang 1 - ...)" cover/intro entry!
        var result = new List<TocChapterItem>(detectedChapters.Count);
        for (var i = 0; i < detectedChapters.Count; i++)
        {
            var start = detectedChapters[i].StartPage;
            var end = i + 1 < detectedChapters.Count
                ? Math.Max(start, detectedChapters[i + 1].StartPage - 1)
                : totalPages;

            var sections = BuildSectionRanges(detectedChapters[i].Sections, start, end);
            result.Add(new TocChapterItem(i + 1, detectedChapters[i].Title, start, end, sections));
        }

        return result;
    }

    private static List<int> BuildScannedTocProbePageList(int totalPages)
    {
        if (totalPages <= 30)
        {
            return Enumerable.Range(1, totalPages).ToList();
        }

        // First 15 pages (cover + front TOC + Chương mở đầu / Chương 1 & printed-page offset)
        // + Last 15 pages (back TOC such as pages 289-290 in Vietnamese textbooks)
        var pages = new List<int>(30);
        for (var p = 1; p <= 15; p++)
        {
            pages.Add(p);
        }
        for (var p = totalPages - 14; p <= totalPages; p++)
        {
            pages.Add(p);
        }
        return pages;
    }

    private static byte[]? TrySlicePdfPagesUnderLimit(byte[] fullPdfBytes, ref List<int> pageNumbers, long maxBytes)
    {
        var sliced = TrySlicePdfPages(fullPdfBytes, pageNumbers);
        if (sliced is null)
        {
            return null;
        }

        if (sliced.Length <= maxBytes)
        {
            return sliced;
        }

        // Shrink probe window gracefully (10+10, then 6+6) only if scans are very high-DPI
        int[] halfSizes = [10, 6];
        foreach (var half in halfSizes)
        {
            var frontHalf = pageNumbers.Take(Math.Min(half, pageNumbers.Count)).ToList();
            var backHalf = pageNumbers.Skip(Math.Max(frontHalf.Count, pageNumbers.Count - half)).ToList();
            var reduced = frontHalf.Concat(backHalf).Distinct().OrderBy(p => p).ToList();

            sliced = TrySlicePdfPages(fullPdfBytes, reduced);
            if (sliced is not null && sliced.Length <= maxBytes)
            {
                pageNumbers = reduced;
                return sliced;
            }
        }

        return null;
    }

    private static byte[]? TrySlicePdfPages(byte[] fullPdfBytes, IReadOnlyList<int> oneBasedPages)
    {
        try
        {
            using var inputStream = new MemoryStream(fullPdfBytes, writable: false);
            using var inputDoc = PdfReader.Open(inputStream, PdfDocumentOpenMode.Import);
            using var outputDoc = new SharpPdfDocument();

            foreach (var pageNum in oneBasedPages)
            {
                var zeroIdx = pageNum - 1;
                if (zeroIdx >= 0 && zeroIdx < inputDoc.PageCount)
                {
                    outputDoc.AddPage(inputDoc.Pages[zeroIdx]);
                }
            }

            if (outputDoc.PageCount == 0)
            {
                return null;
            }

            using var outStream = new MemoryStream();
            outputDoc.Save(outStream, closeStream: false);
            return outStream.ToArray();
        }
        catch
        {
            return null;
        }
    }

    public static IReadOnlyList<(string MimeType, byte[] Content)> TryExtractPdfPageImages(
        byte[] fullPdfBytes,
        IReadOnlyList<int> oneBasedPages,
        int maxImages = 12)
    {
        try
        {
            using var document = PdfPigDocument.Open(fullPdfBytes);
            return ExtractEmbeddedImagesFromPdfPages(document, oneBasedPages, maxImages);
        }
        catch
        {
            return [];
        }
    }

    private static List<(string MimeType, byte[] Content)> ExtractEmbeddedImagesFromPdfPages(
        PdfPigDocument document,
        IReadOnlyList<int> pageNumbers,
        int maxImages)
    {
        var images = new List<(string MimeType, byte[] Content)>();
        long totalBytes = 0;

        foreach (var pageNum in pageNumbers)
        {
            if (images.Count >= maxImages || pageNum < 1 || pageNum > document.NumberOfPages)
            {
                break;
            }

            var page = document.GetPage(pageNum);
            foreach (var img in page.GetImages())
            {
                if (images.Count >= maxImages)
                {
                    break;
                }

                byte[]? imgBytes = null;
                string? mime = null;

                if (img.TryGetPng(out var pngBytes) && pngBytes.Length > 0)
                {
                    imgBytes = pngBytes;
                    mime = "image/png";
                }
                else if (img.RawBytes.Length >= 3 &&
                         img.RawBytes[0] == 0xFF &&
                         img.RawBytes[1] == 0xD8 &&
                         img.RawBytes[2] == 0xFF)
                {
                    imgBytes = img.RawBytes.ToArray();
                    mime = "image/jpeg";
                }

                if (imgBytes is null || mime is null || imgBytes.Length > MaxImageBytes)
                {
                    continue;
                }

                if (totalBytes + imgBytes.Length > MaxGeminiInlineBytes)
                {
                    break;
                }

                images.Add((mime, imgBytes));
                totalBytes += imgBytes.Length;
                break; // 1 primary scan image per page
            }
        }

        return images;
    }

    // =========================================================================
    // DOCX 2-CASE HANDLING (TEXT vs IMAGE-ONLY DOCX)
    // =========================================================================

    private static ExtractedDocumentContent ExtractDocxFullContent(byte[] bytes)
    {
        var sections = SplitDocxIntoSections(bytes);
        if (sections.Count > 0)
        {
            var sb = new StringBuilder();
            foreach (var (title, _, content) in sections)
            {
                sb.AppendLine($"--- {title} ---");
                sb.AppendLine(content);
                if (sb.Length >= MaxPromptChars)
                {
                    break;
                }
            }

            return new ExtractedDocumentContent(
                DocumentContentKind.TextBased,
                TruncateForPrompt(sb.ToString()),
                null,
                null,
                1,
                sections.Count,
                sections.Count);
        }

        var embeddedImages = ExtractDocxEmbeddedImages(bytes, MaxImagesPerRequest);
        if (embeddedImages.Count > 0)
        {
            return new ExtractedDocumentContent(
                DocumentContentKind.ImageOnlyDocx,
                null,
                null,
                embeddedImages,
                1,
                embeddedImages.Count,
                embeddedImages.Count);
        }

        throw new BadRequestException("File DOCX không có nội dung văn bản hoặc hình ảnh hợp lệ.");
    }

    private static ExtractedDocumentContent ExtractDocxSectionRangeContent(byte[] bytes, int startPage, int endPage)
    {
        var sections = SplitDocxIntoSections(bytes);
        if (sections.Count > 0)
        {
            if (startPage > sections.Count)
            {
                throw new BadRequestException($"Tài liệu DOCX chỉ có {sections.Count} phần/chương, không thể đọc từ phần {startPage}.");
            }

            var actualEnd = Math.Min(endPage, sections.Count);
            var sb = new StringBuilder();
            for (var i = startPage - 1; i < actualEnd; i++)
            {
                sb.AppendLine($"--- Phần {i + 1}: {sections[i].Title} ---");
                sb.AppendLine(sections[i].Content);
            }

            return new ExtractedDocumentContent(
                DocumentContentKind.TextBased,
                TruncateForPrompt(sb.ToString()),
                null,
                null,
                startPage,
                actualEnd,
                sections.Count);
        }

        var embeddedImages = ExtractDocxEmbeddedImages(bytes, MaxImagesPerRequest);
        if (embeddedImages.Count > 0)
        {
            if (startPage > embeddedImages.Count)
            {
                throw new BadRequestException($"Tài liệu DOCX chỉ có {embeddedImages.Count} ảnh, không thể đọc từ ảnh {startPage}.");
            }

            var actualEnd = Math.Min(endPage, embeddedImages.Count);
            var slice = embeddedImages.Skip(startPage - 1).Take(actualEnd - startPage + 1).ToList();
            return new ExtractedDocumentContent(
                DocumentContentKind.ImageOnlyDocx,
                null,
                null,
                slice,
                startPage,
                actualEnd,
                embeddedImages.Count);
        }

        throw new BadRequestException("Khoảng phần/trang đã chọn trong file DOCX không có nội dung.");
    }

    private static TocProbeResult PrepareDocxTocProbe(string hash, byte[] bytes)
    {
        var sections = SplitDocxIntoSections(bytes);
        if (sections.Count > 0)
        {
            var chapters = sections
                .Select((s, idx) => new TocChapterItem(
                    idx + 1,
                    s.Title,
                    idx + 1,
                    idx + 1,
                    s.SubSections.Select(sub => new TocSectionItem(sub, idx + 1, idx + 1)).ToList()))
                .ToList();

            return new TocProbeResult(
                hash,
                sections.Count,
                DocumentContentKind.TextBased,
                DirectChapters: chapters,
                TocPagesText: null,
                OffsetHintText: null,
                ProbePdfBytes: null,
                ProbePdfOriginalPages: null,
                ProbeImages: null,
                FallbackTextChapters: null);
        }

        var images = ExtractDocxEmbeddedImages(bytes, MaxImagesPerRequest);
        if (images.Count > 0)
        {
            var chapters = new List<TocChapterItem>
            {
                new(1, $"Tài liệu ảnh DOCX ({images.Count} ảnh)", 1, images.Count)
            };

            return new TocProbeResult(
                hash,
                images.Count,
                DocumentContentKind.ImageOnlyDocx,
                DirectChapters: chapters,
                TocPagesText: null,
                OffsetHintText: null,
                ProbePdfBytes: null,
                ProbePdfOriginalPages: null,
                ProbeImages: null,
                FallbackTextChapters: null);
        }

        throw new BadRequestException("File DOCX không có nội dung văn bản hoặc hình ảnh.");
    }

    private static List<(string Title, List<string> SubSections, string Content)> SplitDocxIntoSections(byte[] bytes)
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

            var sections = new List<(string Title, List<string> SubSections, string Content)>();
            var currentTitle = string.Empty;
            var currentSubSections = new List<string>();
            var currentBuffer = new StringBuilder();
            const int maxCharsPerVirtualPage = 4500;
            var hasSeenChapter = false;

            foreach (var para in body.Elements<Paragraph>())
            {
                var text = para.InnerText?.Trim();
                if (string.IsNullOrWhiteSpace(text))
                {
                    continue;
                }

                var styleId = para.ParagraphProperties?.ParagraphStyleId?.Val?.Value ?? string.Empty;
                var isTopHeading = styleId.Equals("Heading1", StringComparison.OrdinalIgnoreCase)
                    || (text.Length is >= 4 and <= 120 && ChapterHeadingRegex().IsMatch(text));
                var isSubHeading = styleId.Equals("Heading2", StringComparison.OrdinalIgnoreCase)
                    || styleId.Equals("Heading3", StringComparison.OrdinalIgnoreCase)
                    || (text.Length is >= 5 and <= 120 && SectionHeadingRegex().IsMatch(text));

                if (isTopHeading)
                {
                    if (IsSkippableFrontOrBackMatter(text))
                    {
                        // Flush only if we already started a real chapter; skip front-matter intro
                        if (hasSeenChapter && currentBuffer.Length > 0)
                        {
                            sections.Add((currentTitle, [.. currentSubSections], currentBuffer.ToString().Trim()));
                            currentBuffer.Clear();
                            currentSubSections.Clear();
                        }
                        currentTitle = string.Empty;
                        continue;
                    }

                    if (hasSeenChapter && currentBuffer.Length > 0 && !string.IsNullOrWhiteSpace(currentTitle))
                    {
                        sections.Add((currentTitle, [.. currentSubSections], currentBuffer.ToString().Trim()));
                        currentBuffer.Clear();
                        currentSubSections.Clear();
                    }
                    else if (!hasSeenChapter)
                    {
                        // Discard front-matter before first real chapter
                        currentBuffer.Clear();
                        currentSubSections.Clear();
                    }

                    hasSeenChapter = true;
                    currentTitle = CleanTitle(text);
                }
                else if (isSubHeading && currentSubSections.Count < 15)
                {
                    currentSubSections.Add(CleanTitle(text));
                }

                currentBuffer.AppendLine(text);

                if (currentBuffer.Length >= maxCharsPerVirtualPage)
                {
                    var sectionTitle = string.IsNullOrWhiteSpace(currentTitle)
                        ? $"Phần {sections.Count + 1}"
                        : currentTitle;
                    sections.Add((sectionTitle, [.. currentSubSections], currentBuffer.ToString().Trim()));
                    currentBuffer.Clear();
                    currentSubSections.Clear();
                    currentTitle = $"Phần {sections.Count + 1}";
                }
            }

            if (currentBuffer.Length > 0 && CountLetters(currentBuffer.ToString()) >= 20)
            {
                var finalTitle = string.IsNullOrWhiteSpace(currentTitle)
                    ? $"Phần {sections.Count + 1}"
                    : currentTitle;
                sections.Add((finalTitle, [.. currentSubSections], currentBuffer.ToString().Trim()));
            }

            return sections;
        }
        catch (Exception ex) when (ex is not AppException)
        {
            throw new BadRequestException("Không thể đọc file DOCX. Vui lòng kiểm tra file không bị hỏng.");
        }
    }

    private static List<(string MimeType, byte[] Content)> ExtractDocxEmbeddedImages(byte[] bytes, int maxImages)
    {
        try
        {
            using var ms = new MemoryStream(bytes, writable: false);
            using var doc = WordprocessingDocument.Open(ms, false);
            var imageParts = doc.MainDocumentPart?.ImageParts;
            if (imageParts is null)
            {
                return [];
            }

            var result = new List<(string MimeType, byte[] Content)>();
            foreach (var part in imageParts)
            {
                if (result.Count >= maxImages)
                {
                    break;
                }

                var mime = part.ContentType?.ToLowerInvariant() ?? string.Empty;
                if (mime is not ("image/jpeg" or "image/png" or "image/webp"))
                {
                    continue;
                }

                using var stream = part.GetStream();
                using var copy = new MemoryStream();
                stream.CopyTo(copy);
                var data = copy.ToArray();
                if (data.Length > 0 && data.Length <= MaxImageBytes)
                {
                    result.Add((mime, data));
                }
            }

            return result;
        }
        catch
        {
            return [];
        }
    }

    // =========================================================================
    // SHARED HELPERS
    // =========================================================================

    private static List<TocSectionItem>? BuildSectionRanges(
        List<(string Title, int StartPage)> rawSections,
        int chapterStart,
        int chapterEnd)
    {
        if (rawSections.Count == 0)
        {
            return null;
        }

        var result = new List<TocSectionItem>(rawSections.Count);
        for (var i = 0; i < rawSections.Count; i++)
        {
            var start = Math.Clamp(rawSections[i].StartPage, chapterStart, chapterEnd);
            var end = i + 1 < rawSections.Count
                ? Math.Clamp(rawSections[i + 1].StartPage - 1, start, chapterEnd)
                : chapterEnd;

            result.Add(new TocSectionItem(rawSections[i].Title, start, end));
        }

        return result;
    }

    private static List<TocChapterItem> BuildEvenChunks(int totalPages)
    {
        var chapters = new List<TocChapterItem>();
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

    private static bool LooksLikeTocContinuation(string text)
    {
        var lines = text.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);
        if (lines.Length == 0)
        {
            return false;
        }

        var linesEndingWithPageNum = lines.Count(l => TrailingPageNumberRegex().IsMatch(l.Trim()));
        return linesEndingWithPageNum >= 3 || (lines.Length > 0 && linesEndingWithPageNum / (double)lines.Length >= 0.35);
    }

    public static bool IsSkippableFrontOrBackMatter(string title)
        => FrontBackMatterRegex().IsMatch(title.Trim());

    private static string CleanTitle(string raw)
    {
        var cleaned = string.Join(' ', raw.Trim().Split(['\r', '\n', '\t', ' '], StringSplitOptions.RemoveEmptyEntries));
        return cleaned.Length > 150 ? cleaned[..150] : cleaned;
    }

    private static int CountLetters(string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return 0;
        }

        var count = 0;
        foreach (var ch in text)
        {
            if (char.IsLetter(ch))
            {
                count++;
            }
        }
        return count;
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

    [GeneratedRegex(@"^(chương\s+(mở\s+đầu|[0-9ivxlcdm]+)|chuong\s+(mo\s+dau|[0-9ivxlcdm]+)|chapter\s+[0-9ivxlcdm]+|phần\s+[0-9ivxlcdm]+|phan\s+[0-9ivxlcdm]+|part\s+[0-9ivxlcdm]+|bài\s+[0-9ivxlcdm]+|unit\s+[0-9ivxlcdm]+|module\s+[0-9ivxlcdm]+)([\s.:\-]|$)", RegexOptions.IgnoreCase)]
    private static partial Regex ChapterHeadingRegex();

    [GeneratedRegex(@"^([IVX]{1,4}\.\s+\S+|[0-9]{1,2}\.\s+[A-ZÀ-Ỹ]\S+|[0-9]{1,2}\.[0-9]{1,2}\.?\s+\S+)")]
    private static partial Regex SectionHeadingRegex();

    [GeneratedRegex(@"(^|\n)\s*(mục\s+lục|muc\s+luc|table\s+of\s+contents|contents)\s*($|\n)", RegexOptions.IgnoreCase)]
    private static partial Regex TocHeaderRegex();

    [GeneratedRegex(@"^(bìa|lời\s+nói\s+đầu|lời\s+giới\s+thiệu|lời\s+cảm\s+ơn|lời\s+mở\s+đầu|mục\s+lục|table\s+of\s+contents|contents|danh\s+mục|tài\s+liệu\s+tham\s+khảo|phụ\s+lục|preface|acknowledgments?|references|bibliography|cover)\b", RegexOptions.IgnoreCase)]
    private static partial Regex FrontBackMatterRegex();

    [GeneratedRegex(@"[\.\s…·_-]+\d{1,4}$")]
    private static partial Regex TrailingPageNumberRegex();
}
