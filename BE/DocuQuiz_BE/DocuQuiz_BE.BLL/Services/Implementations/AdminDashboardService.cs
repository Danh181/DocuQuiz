using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Admin;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class AdminDashboardService : IAdminDashboardService
{
    private readonly IAdminDashboardRepository _dashboardRepository;

    public AdminDashboardService(IAdminDashboardRepository dashboardRepository)
    {
        _dashboardRepository = dashboardRepository;
    }

    public async Task<AdminDashboardSummaryResponse> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var startOfTodayUtc = QuotaHelper.GetStartOfTodayVietnamUtc();
        var stats = await _dashboardRepository.GetSummaryAsync(startOfTodayUtc, cancellationToken);

        return new AdminDashboardSummaryResponse(
            stats.TotalUsers,
            stats.ActiveUsers,
            stats.NewUsersToday,
            stats.TotalDecks,
            stats.PublicDecks,
            stats.TotalQuestions,
            stats.PendingReports,
            stats.TotalPaidOrders,
            stats.TotalRevenueVnd,
            stats.RevenueTodayVnd,
            stats.TotalCreditsSold);
    }
}
