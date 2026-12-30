namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public sealed record AdminDashboardStatsProjection(
    int TotalUsers,
    int ActiveUsers,
    int NewUsersToday,
    int TotalDecks,
    int PublicDecks,
    int PendingReports,
    int TotalPaidOrders,
    long TotalRevenueVnd,
    long RevenueTodayVnd,
    long RevenueThisWeekVnd,
    long RevenueThisMonthVnd,
    long TotalCreditsSold);

public sealed record PaidOrderRevenueRow(
    DateTime PaidAtUtc,
    long AmountVnd,
    int CreditsAdded);

public interface IAdminDashboardRepository
{
    Task<AdminDashboardStatsProjection> GetSummaryAsync(
        DateTime startOfTodayUtc,
        DateTime startOfWeekUtc,
        DateTime startOfMonthUtc,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PaidOrderRevenueRow>> GetPaidOrdersInRangeAsync(
        DateTime fromUtc,
        DateTime toUtcExclusive,
        CancellationToken cancellationToken = default);
}
