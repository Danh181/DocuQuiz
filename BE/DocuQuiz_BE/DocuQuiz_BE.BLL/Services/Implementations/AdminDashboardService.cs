using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Admin;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class AdminDashboardService : IAdminDashboardService
{
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private readonly IAdminDashboardRepository _dashboardRepository;

    public AdminDashboardService(IAdminDashboardRepository dashboardRepository)
    {
        _dashboardRepository = dashboardRepository;
    }

    public async Task<AdminDashboardSummaryResponse> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var todayVn = QuotaHelper.GetTodayVietnamDate();
        var startOfTodayUtc = ToVietnamMidnightUtc(todayVn);
        var startOfWeekUtc = ToVietnamMidnightUtc(GetStartOfVietnamWeek(todayVn));
        var startOfMonthUtc = ToVietnamMidnightUtc(new DateOnly(todayVn.Year, todayVn.Month, 1));

        var stats = await _dashboardRepository.GetSummaryAsync(
            startOfTodayUtc,
            startOfWeekUtc,
            startOfMonthUtc,
            cancellationToken);

        return new AdminDashboardSummaryResponse(
            stats.TotalUsers,
            stats.ActiveUsers,
            stats.NewUsersToday,
            stats.TotalDecks,
            stats.PublicDecks,
            stats.PendingReports,
            stats.TotalPaidOrders,
            stats.TotalRevenueVnd,
            stats.RevenueTodayVnd,
            stats.RevenueThisWeekVnd,
            stats.RevenueThisMonthVnd,
            stats.TotalCreditsSold);
    }

    public async Task<AdminRevenueReportResponse> GetRevenueReportAsync(
        AdminRevenueQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var period = (query.Period ?? "day").Trim().ToLowerInvariant();
        var todayVn = QuotaHelper.GetTodayVietnamDate();
        var toUtcExclusive = ToVietnamMidnightUtc(todayVn.AddDays(1));

        List<(string Label, DateOnly Start, DateOnly End)> buckets;
        switch (period)
        {
            case "day":
            {
                var count = query.Count ?? 14;
                if (count is < 1 or > 90)
                {
                    throw new BadRequestException("Với period=day, count phải từ 1 đến 90 ngày.");
                }

                buckets = new List<(string, DateOnly, DateOnly)>(count);
                var startDate = todayVn.AddDays(-(count - 1));
                for (var i = 0; i < count; i++)
                {
                    var d = startDate.AddDays(i);
                    buckets.Add((d.ToString("dd/MM"), d, d));
                }
                break;
            }

            case "week":
            {
                var count = query.Count ?? 8;
                if (count is < 1 or > 52)
                {
                    throw new BadRequestException("Với period=week, count phải từ 1 đến 52 tuần.");
                }

                buckets = new List<(string, DateOnly, DateOnly)>(count);
                var currentWeekStart = GetStartOfVietnamWeek(todayVn);
                var firstWeekStart = currentWeekStart.AddDays(-7 * (count - 1));
                for (var i = 0; i < count; i++)
                {
                    var ws = firstWeekStart.AddDays(7 * i);
                    var we = ws.AddDays(6);
                    var clampedEnd = we > todayVn ? todayVn : we;
                    buckets.Add(($"{ws:dd/MM} - {clampedEnd:dd/MM}", ws, clampedEnd));
                }
                break;
            }

            case "month":
            {
                var count = query.Count ?? 6;
                if (count is < 1 or > 24)
                {
                    throw new BadRequestException("Với period=month, count phải từ 1 đến 24 tháng.");
                }

                buckets = new List<(string, DateOnly, DateOnly)>(count);
                var currentMonthStart = new DateOnly(todayVn.Year, todayVn.Month, 1);
                var firstMonthStart = currentMonthStart.AddMonths(-(count - 1));
                for (var i = 0; i < count; i++)
                {
                    var ms = firstMonthStart.AddMonths(i);
                    var me = new DateOnly(ms.Year, ms.Month, DateTime.DaysInMonth(ms.Year, ms.Month));
                    var clampedEnd = me > todayVn ? todayVn : me;
                    buckets.Add(($"{ms:MM/yyyy}", ms, clampedEnd));
                }
                break;
            }

            default:
                throw new BadRequestException("Period chỉ chấp nhận: day, week hoặc month.");
        }

        var fromDate = buckets[0].Start;
        var fromUtc = ToVietnamMidnightUtc(fromDate);
        var paidOrders = await _dashboardRepository.GetPaidOrdersInRangeAsync(fromUtc, toUtcExclusive, cancellationToken);

        var statsByBucket = new Dictionary<DateOnly, (long Revenue, int Count, long Credits)>();
        foreach (var order in paidOrders)
        {
            var paidDateVn = DateOnly.FromDateTime(order.PaidAtUtc.Add(VietnamOffset));
            var bucketKey = period switch
            {
                "week" => GetStartOfVietnamWeek(paidDateVn),
                "month" => new DateOnly(paidDateVn.Year, paidDateVn.Month, 1),
                _ => paidDateVn
            };

            if (statsByBucket.TryGetValue(bucketKey, out var existing))
            {
                statsByBucket[bucketKey] = (
                    existing.Revenue + order.AmountVnd,
                    existing.Count + 1,
                    existing.Credits + order.CreditsAdded);
            }
            else
            {
                statsByBucket[bucketKey] = (order.AmountVnd, 1, order.CreditsAdded);
            }
        }

        var points = new List<RevenuePointResponse>(buckets.Count);
        long totalRevenue = 0;
        int totalOrders = 0;
        long totalCredits = 0;

        foreach (var (label, start, end) in buckets)
        {
            statsByBucket.TryGetValue(start, out var s);
            totalRevenue += s.Revenue;
            totalOrders += s.Count;
            totalCredits += s.Credits;

            points.Add(new RevenuePointResponse(label, start, end, s.Revenue, s.Count, s.Credits));
        }

        return new AdminRevenueReportResponse(
            period,
            fromDate,
            todayVn,
            totalRevenue,
            totalOrders,
            totalCredits,
            points);
    }

    private static DateOnly GetStartOfVietnamWeek(DateOnly date)
    {
        // ISO week starting Monday (Thứ 2)
        var diff = ((int)date.DayOfWeek - (int)DayOfWeek.Monday + 7) % 7;
        return date.AddDays(-diff);
    }

    private static DateTime ToVietnamMidnightUtc(DateOnly vnDate)
        => DateTime.SpecifyKind(vnDate.ToDateTime(TimeOnly.MinValue).Subtract(VietnamOffset), DateTimeKind.Utc);
}
