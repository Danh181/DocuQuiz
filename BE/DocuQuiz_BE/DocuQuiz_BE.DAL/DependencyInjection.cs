using DocuQuiz_BE.DAL.Data;
using DocuQuiz_BE.DAL.Repositories.Implementations;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DocuQuiz_BE.DAL;

public static class DependencyInjection
{
    public static IServiceCollection AddDalServices(this IServiceCollection services, string? connectionString)
    {
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(connectionString));

        services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IHealthRepository, HealthRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IDeckRepository, DeckRepository>();
        services.AddScoped<IQuestionRepository, QuestionRepository>();
        services.AddScoped<IDocumentCacheRepository, DocumentCacheRepository>();
        services.AddScoped<IPaymentOrderRepository, PaymentOrderRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IDeckReportRepository, DeckReportRepository>();
        services.AddScoped<IDeckRatingRepository, DeckRatingRepository>();
        services.AddScoped<ICreditPackageRepository, CreditPackageRepository>();
        services.AddScoped<IAdminDashboardRepository, AdminDashboardRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<IEmailOtpRepository, EmailOtpRepository>();
        services.AddScoped<IDeckBookmarkRepository, DeckBookmarkRepository>();

        return services;
    }
}
