namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record AdminDashboardStatsProjection(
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

public interface IAdminDashboardRepository
{
    Task<AdminDashboardStatsProjection> GetSummaryAsync(DateTime startOfTodayUtc, CancellationToken cancellationToken = default);
}
