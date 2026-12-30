using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DocuQuiz_BE.BLL;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.Common;
using DocuQuiz_BE.Middlewares;
using DocuQuiz_BE.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

var renderPort = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(renderPort))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{renderPort}");
}

const string FrontendCorsPolicy = "FrontendCors";

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(kvp => kvp.Value?.Errors.Count > 0)
                .ToDictionary(
                    kvp => string.IsNullOrWhiteSpace(kvp.Key) ? "request" : kvp.Key,
                    kvp => kvp.Value!.Errors
                        .Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "Giá trị không hợp lệ." : e.ErrorMessage)
                        .ToArray());

            var response = new ApiErrorResponse(
                StatusCodes.Status400BadRequest,
                "Dữ liệu đầu vào không hợp lệ.",
                errors);

            return new BadRequestObjectResult(response);
        };
    });

builder.Services.AddBllServices(builder.Configuration);

var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName);
var jwtSecret = jwtSection["SecretKey"] ?? string.Empty;
var jwtIssuer = jwtSection["Issuer"] ?? "DocuQuiz_BE";
var jwtAudience = jwtSection["Audience"] ?? "DocuQuiz_FE";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(
                jwtSecret.Length >= 32 ? jwtSecret : jwtSecret.PadRight(32, '_')))
        };

        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var email = context.Principal?.FindFirstValue("Email")
                    ?? context.Principal?.FindFirstValue("email");

                if (string.IsNullOrWhiteSpace(email))
                {
                    context.Fail("Token thiếu thông tin Email.");
                    return;
                }

                var authService = context.HttpContext.RequestServices.GetRequiredService<IAuthService>();
                var identity = await authService.ResolveTokenIdentityAsync(email, context.HttpContext.RequestAborted);
                if (identity is null)
                {
                    context.Fail("Tài khoản không tồn tại.");
                    return;
                }

                if (context.Principal?.Identity is ClaimsIdentity claimsIdentity)
                {
                    claimsIdentity.AddClaim(new Claim(ClaimTypes.NameIdentifier, identity.UserId.ToString()));
                    claimsIdentity.AddClaim(new Claim(ClaimTypes.Role, identity.Role.ToString()));
                }
            },
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json; charset=utf-8";
                var payload = new ApiErrorResponse(
                    StatusCodes.Status401Unauthorized,
                    "Vui lòng đăng nhập để sử dụng tính năng này.");
                await context.Response.WriteAsync(JsonSerializer.Serialize(payload, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                }));
            },
            OnForbidden = async context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json; charset=utf-8";
                var payload = new ApiErrorResponse(
                    StatusCodes.Status403Forbidden,
                    "Bạn không có quyền thực hiện thao tác này.");
                await context.Response.WriteAsync(JsonSerializer.Serialize(payload, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                }));
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds)).ToString();
        }

        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";

        var payload = new ApiErrorResponse(
            StatusCodes.Status429TooManyRequests,
            "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");

        await context.HttpContext.Response.WriteAsync(
            JsonSerializer.Serialize(payload, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }),
            cancellationToken);
    };

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
    {
        if (HttpMethods.IsOptions(httpContext.Request.Method))
        {
            return RateLimitPartition.GetNoLimiter("cors-preflight");
        }

        var clientIp = ResolveClientIp(httpContext);
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"global:{clientIp}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    options.AddPolicy(RateLimitPolicies.AuthStrict, httpContext =>
    {
        var clientIp = ResolveClientIp(httpContext);
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"auth:{clientIp}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    options.AddPolicy(RateLimitPolicies.OtpSend, httpContext =>
    {
        var clientIp = ResolveClientIp(httpContext);
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"otp:{clientIp}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    options.AddPolicy(RateLimitPolicies.AiHeavy, httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);
        var key = string.IsNullOrWhiteSpace(userId) ? $"ip:{ResolveClientIp(httpContext)}" : $"user:{userId}";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"ai:{key}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(5),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

var allowedOrigins = ResolveAllowedOrigins(builder.Configuration);

builder.Services.AddCors(options =>
{
    options.AddPolicy(FrontendCorsPolicy, policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "DocuQuiz API",
        Version = "v1",
        Description = "ASP.NET Core 8 Web API (3-Layer) cho nền tảng DocuQuiz."
    });

    var bearerScheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Description = "Nhập JWT token theo định dạng: Bearer {token}",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Reference = new OpenApiReference
        {
            Type = ReferenceType.SecurityScheme,
            Id = JwtBearerDefaults.AuthenticationScheme
        }
    };

    options.AddSecurityDefinition(JwtBearerDefaults.AuthenticationScheme, bearerScheme);
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { bearerScheme, Array.Empty<string>() }
    });
});

var app = builder.Build();

app.UseForwardedHeaders();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseMiddleware<GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

if (string.IsNullOrWhiteSpace(renderPort))
{
    app.UseHttpsRedirection();
}

app.UseCors(FrontendCorsPolicy);

app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();

app.Run();

static string ResolveClientIp(HttpContext httpContext)
    => httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

static string[] ResolveAllowedOrigins(IConfiguration configuration)
{
    var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    if (origins.Length == 0)
    {
        var raw = configuration["Cors:AllowedOrigins"];
        if (!string.IsNullOrWhiteSpace(raw))
        {
            origins = raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        }
    }

    var normalized = origins
        .Select(o => o.Trim().TrimEnd('/'))
        .Where(o => !string.IsNullOrWhiteSpace(o))
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();

    return normalized.Length > 0 ? normalized : ["http://localhost:3000"];
}
