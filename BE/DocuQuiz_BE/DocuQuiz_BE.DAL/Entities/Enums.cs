namespace DocuQuiz_BE.DAL.Entities;

public enum UserRole
{
    User,
    Admin
}

public enum UserStatus
{
    Active,
    Locked,
    Deleted
}

public enum DeckSourceType
{
    Manual,
    DocWithKey,
    RawDoc,
    Images
}

public enum PaymentOrderStatus
{
    Pending,
    Paid,
    Expired
}

public enum DeckReportReason
{
    Spam,
    InappropriateContent,
    CopyrightViolation,
    IncorrectAnswers,
    Other
}

public enum DeckReportStatus
{
    Pending,
    Dismissed,
    Resolved
}

public enum NotificationType
{
    DeckRated,
    DeckUnpublished,
    ReportSubmitted,
    ReportDismissed,
    ReportResolved,
    PaymentSucceeded,
    QuotaDeducted,
    DailyQuotaReset
}

public enum EmailOtpPurpose
{
    Register,
    ResetPassword
}
