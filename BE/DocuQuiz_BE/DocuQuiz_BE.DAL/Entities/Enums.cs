namespace DocuQuiz_BE.DAL.Entities;

public enum UserRole
{
    User,
    Admin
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
