using System.ComponentModel.DataAnnotations;

namespace DocuQuiz_BE.BLL.DTOs.Admin;

public sealed record AdminDashboardSummaryResponse(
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

public sealed class AdminRevenueQueryRequest
{
    [RegularExpression("^(day|week|month)$", ErrorMessage = "Period chỉ chấp nhận: day, week hoặc month.")]
    public string Period { get; set; } = "day";

    [Range(1, 90, ErrorMessage = "Count phải từ 1 đến 90.")]
    public int? Count { get; set; }
}

public sealed record RevenuePointResponse(
    string Label,
    DateOnly PeriodStartDate,
    DateOnly PeriodEndDate,
    long RevenueVnd,
    int PaidOrderCount,
    long CreditsSold);

public sealed record AdminRevenueReportResponse(
    string Period,
    DateOnly FromDate,
    DateOnly ToDate,
    long TotalRevenueVnd,
    int TotalPaidOrders,
    long TotalCreditsSold,
    IReadOnlyList<RevenuePointResponse> Points);
