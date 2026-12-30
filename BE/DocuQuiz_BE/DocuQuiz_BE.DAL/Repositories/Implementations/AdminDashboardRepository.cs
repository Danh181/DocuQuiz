using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Repositories.Implementations;

public class AdminDashboardRepository : IAdminDashboardRepository
{
    private readonly AppDbContext _context;

    public AdminDashboardRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<AdminDashboardStatsProjection> GetSummaryAsync(
        DateTime startOfTodayUtc,
        DateTime startOfWeekUtc,
        DateTime startOfMonthUtc,
        CancellationToken cancellationToken = default)
    {
        var totalUsers = await _context.Users.CountAsync(cancellationToken);
        var activeUsers = await _context.Users.CountAsync(u => u.Status == UserStatus.Active, cancellationToken);
        var newUsersToday = await _context.Users.CountAsync(u => u.CreatedAt >= startOfTodayUtc, cancellationToken);

        var totalDecks = await _context.Decks.CountAsync(cancellationToken);
        var publicDecks = await _context.Decks.CountAsync(d => d.IsPublic, cancellationToken);

        var pendingReports = await _context.DeckReports.CountAsync(
            r => r.Status == DeckReportStatus.Pending,
            cancellationToken);

        var paidOrdersQuery = _context.PaymentOrders.Where(p => p.Status == PaymentOrderStatus.Paid);
        var totalPaidOrders = await paidOrdersQuery.CountAsync(cancellationToken);
        var totalRevenueVnd = await paidOrdersQuery.SumAsync(p => (long?)p.AmountVnd, cancellationToken) ?? 0L;
        var revenueTodayVnd = await paidOrdersQuery
            .Where(p => p.PaidAt >= startOfTodayUtc)
            .SumAsync(p => (long?)p.AmountVnd, cancellationToken) ?? 0L;
        var revenueThisWeekVnd = await paidOrdersQuery
            .Where(p => p.PaidAt >= startOfWeekUtc)
            .SumAsync(p => (long?)p.AmountVnd, cancellationToken) ?? 0L;
        var revenueThisMonthVnd = await paidOrdersQuery
            .Where(p => p.PaidAt >= startOfMonthUtc)
            .SumAsync(p => (long?)p.AmountVnd, cancellationToken) ?? 0L;
        var totalCreditsSold = await paidOrdersQuery.SumAsync(p => (long?)p.CreditsAdded, cancellationToken) ?? 0L;

        return new AdminDashboardStatsProjection(
            totalUsers,
            activeUsers,
            newUsersToday,
            totalDecks,
            publicDecks,
            pendingReports,
            totalPaidOrders,
            totalRevenueVnd,
            revenueTodayVnd,
            revenueThisWeekVnd,
            revenueThisMonthVnd,
            totalCreditsSold);
    }

    public async Task<IReadOnlyList<PaidOrderRevenueRow>> GetPaidOrdersInRangeAsync(
        DateTime fromUtc,
        DateTime toUtcExclusive,
        CancellationToken cancellationToken = default)
        => await _context.PaymentOrders
            .AsNoTracking()
            .Where(p => p.Status == PaymentOrderStatus.Paid &&
                        p.PaidAt.HasValue &&
                        p.PaidAt.Value >= fromUtc &&
                        p.PaidAt.Value < toUtcExclusive)
            .Select(p => new PaidOrderRevenueRow(p.PaidAt!.Value, p.AmountVnd, p.CreditsAdded))
            .ToListAsync(cancellationToken);
}
