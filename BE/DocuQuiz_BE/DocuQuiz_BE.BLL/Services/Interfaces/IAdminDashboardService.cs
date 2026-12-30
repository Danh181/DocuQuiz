using DocuQuiz_BE.BLL.DTOs.Admin;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IAdminDashboardService
{
    Task<AdminDashboardSummaryResponse> GetSummaryAsync(CancellationToken cancellationToken = default);
    Task<AdminRevenueReportResponse> GetRevenueReportAsync(AdminRevenueQueryRequest query, CancellationToken cancellationToken = default);
}
