namespace DocuQuiz_BE.BLL.Exceptions;

public abstract class AppException : Exception
{
    public int StatusCode { get; }
    public string ErrorCode { get; }
    public IReadOnlyDictionary<string, string[]>? Errors { get; }

    protected AppException(
        string message,
        int statusCode,
        string errorCode,
        IReadOnlyDictionary<string, string[]>? errors = null)
        : base(message)
    {
        StatusCode = statusCode;
        ErrorCode = errorCode;
        Errors = errors;
    }
}

public sealed class BadRequestException : AppException
{
    public BadRequestException(string message, IReadOnlyDictionary<string, string[]>? errors = null)
        : base(message, 400, "BAD_REQUEST", errors)
    {
    }
}

public sealed class UnauthorizedException : AppException
{
    public UnauthorizedException(string message = "Chưa xác thực hoặc thông tin đăng nhập không hợp lệ.")
        : base(message, 401, "UNAUTHORIZED")
    {
    }
}

public sealed class QuotaExceededException : AppException
{
    public QuotaExceededException(string message = "Bạn đã hết lượt tạo AI miễn phí hôm nay và không còn Credit. Vui lòng chờ reset ngày mới (00:00 UTC+7) hoặc nạp thêm Credit.")
        : base(message, 402, "QUOTA_EXCEEDED")
    {
    }
}

public sealed class ForbiddenException : AppException
{
    public ForbiddenException(string message = "Bạn không có quyền thực hiện thao tác này.")
        : base(message, 403, "FORBIDDEN")
    {
    }
}

public sealed class NotFoundException : AppException
{
    public NotFoundException(string message)
        : base(message, 404, "NOT_FOUND")
    {
    }
}

public sealed class ConflictException : AppException
{
    public ConflictException(string message)
        : base(message, 409, "CONFLICT")
    {
    }
}

public sealed class TooManyRequestsException : AppException
{
    public TooManyRequestsException(string message)
        : base(message, 429, "TOO_MANY_REQUESTS")
    {
    }
}

public sealed class ExternalServiceException : AppException
{
    public ExternalServiceException(string message)
        : base(message, 502, "EXTERNAL_SERVICE_ERROR")
    {
    }
}
