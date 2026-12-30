using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Implementations;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DocuQuiz_BE.BLL;

public static class DependencyInjection
{
    public static IServiceCollection AddBllServices(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        services.AddDalServices(connectionString);

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<GeminiOptions>(configuration.GetSection(GeminiOptions.SectionName));
        services.Configure<VnPayOptions>(configuration.GetSection(VnPayOptions.SectionName));
        services.Configure<GoogleAuthOptions>(configuration.GetSection(GoogleAuthOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.Configure<BrevoOptions>(configuration.GetSection(BrevoOptions.SectionName));
        services.Configure<GoogleAppsScriptOptions>(configuration.GetSection(GoogleAppsScriptOptions.SectionName));
        services.Configure<ModerationOptions>(configuration.GetSection(ModerationOptions.SectionName));

        services.AddHttpClient(GeminiApiClient.HttpClientName);
        services.AddHttpClient(SmtpEmailService.BrevoHttpClientName);
        services.AddHttpClient(SmtpEmailService.GasHttpClientName);

        var isConfigured = !string.IsNullOrWhiteSpace(connectionString);
        services.AddScoped<IHealthService>(sp =>
            new HealthService(sp.GetRequiredService<IHealthRepository>(), isConfigured));

        services.AddScoped<IGeminiApiClient, GeminiApiClient>();
        services.AddScoped<IEmailService, SmtpEmailService>();
        services.AddScoped<IGoogleTokenValidator, GoogleTokenValidator>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IDeckService, DeckService>();
        services.AddScoped<IBookmarkService, BookmarkService>();
        services.AddScoped<IQuestionService, QuestionService>();
        services.AddScoped<IAiQuizService, AiQuizService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<ICreditPackageService, CreditPackageService>();
        services.AddScoped<IModerationService, ModerationService>();
        services.AddScoped<IRatingService, RatingService>();
        services.AddScoped<IAdminDashboardService, AdminDashboardService>();
        services.AddScoped<INotificationService, NotificationService>();

        return services;
    }
}
