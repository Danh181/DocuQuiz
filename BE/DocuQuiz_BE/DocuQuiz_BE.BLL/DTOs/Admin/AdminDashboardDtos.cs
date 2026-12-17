namespace DocuQuiz_BE.BLL.DTOs.Admin;

public sealed record AdminDashboardSummaryResponse(
    int TotalUsers,
    int ActiveUsers,
    int NewUsersToday,
    int TotalDecks,
    int PublicDecks,
    int TotalQuestions,
    int PendingReports,
    int TotalPaidOrders,
    long TotalRevenueVnd,
    long RevenueTodayVnd,
    long TotalCreditsSold);
