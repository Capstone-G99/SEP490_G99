using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.OpenApi.Models;
using PianoBeauty.Application;
using PianoBeauty.Infrastructure;
using PianoBeauty.Infrastructure.Persistence;
using FluentValidation;
using PianoBeauty.Application.Common.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using PianoBeauty.Infrastructure.Identity;
using PianoBeauty.API.Services;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using MediatR;

var builder = WebApplication.CreateBuilder(args);

// Keep local API logging self-contained. The Windows Event Log provider can
// throw when the development process is not elevated and mask the real error.
builder.Logging.ClearProviders();
builder.Logging.AddConsole();
builder.Logging.AddDebug();

// ============================================================
// Database Configuration - Entity Framework Core + MySQL
// ============================================================
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

if (!string.IsNullOrWhiteSpace(connectionString))
{
    var localConnection = new MySqlConnector.MySqlConnectionStringBuilder(connectionString);
    if (localConnection.Server.Equals("localhost", StringComparison.OrdinalIgnoreCase)
        || localConnection.Server.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase))
    {
        localConnection.SslMode = MySqlConnector.MySqlSslMode.None;
        // MySQL 8 caching_sha2_password needs the server RSA key without TLS.
        localConnection.AllowPublicKeyRetrieval = true;
        connectionString = localConnection.ConnectionString;
    }
}

builder.Services.AddDbContext<PianoBeautyDbContext>(options =>
{
    options.UseMySql(
        connectionString,
        // Keep EF tooling independent from database availability and credentials.
        // The project targets MySQL 8 in both development and deployment.
        new MySqlServerVersion(new Version(8, 0, 0)),
        mysqlOptions =>
        {
            mysqlOptions.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
            mysqlOptions.EnableRetryOnFailure(
                maxRetryCount: 5,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorNumbersToAdd: null);
        });
});

// ============================================================
// Application & Infrastructure Services
// ============================================================
builder.Services.AddHttpContextAccessor();
builder.Services.AddHttpClient("AddressGeocoding", client =>
{
    client.Timeout = TimeSpan.FromSeconds(8);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("PianoBeauty/1.0");
    client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
});
builder.Services.AddSingleton<AddressGeocodingService>();
builder.Services.AddSingleton<NotificationChangeFeed>();
builder.Services.AddHttpClient(nameof(NotificationSocketRelay));
if (!builder.Environment.IsEnvironment("Testing"))
    builder.Services.AddHostedService<NotificationSocketRelay>();
builder.Services.AddScoped<PianoBeauty.API.Services.WarehouseTransferTaskStore>();
builder.Services.AddScoped<PianoBeauty.API.Services.InventoryAuditStore>();
builder.Services.AddScoped<PianoBeauty.API.Services.DispatchOrderOperations>();
builder.Services.AddScoped<PianoBeauty.Application.Common.Interfaces.IDispatchOrderWorkflow,
    PianoBeauty.API.Services.DispatchOrderWorkflowService>();
builder.Services.AddScoped<PianoBeauty.API.Services.BusinessInventoryOperations>();
builder.Services.AddScoped<PianoBeauty.Application.Common.Interfaces.IBusinessInventoryWorkflow,
    PianoBeauty.API.Services.BusinessInventoryWorkflowService>();
builder.Services.AddScoped<PianoBeauty.API.Services.InventoryAuditTaskOperations>();
builder.Services.AddScoped<PianoBeauty.Application.Common.Interfaces.IInventoryAuditTaskWorkflow,
    PianoBeauty.API.Services.InventoryAuditTaskWorkflowService>();
builder.Services.AddScoped<PianoBeauty.Application.Common.Interfaces.IRepairHistoryRepository, PianoBeauty.API.Services.RepairHistoryReader>();
builder.Services.AddScoped<PianoBeauty.Application.Common.Interfaces.ICurrentUserService, PianoBeauty.API.Services.CurrentUserService>();
builder.Services.AddApplicationServices();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHostedService<DispatchOrderAutoCompletionService>();

// ============================================================
// MVC / Web API Configuration
// ============================================================
builder.Services.AddScoped<PianoBeauty.API.Services.OutboundOrderSelectionService>();
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new UtcDateTimeJsonConverter());
        options.JsonSerializerOptions.Converters.Add(new NullableUtcDateTimeJsonConverter());
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
});

// ============================================================
// JWT Authentication
// ============================================================
var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName);
var jwtOptions = jwtSection.Get<JwtOptions>() ?? new JwtOptions();
var jwtSecret = jwtOptions.Secret;

if (string.IsNullOrWhiteSpace(jwtSecret))
{
    throw new InvalidOperationException(
        "Jwt:Secret chưa được cấu hình. Hãy dùng dotnet user-secrets hoặc biến môi trường.");
}

if (string.IsNullOrWhiteSpace(jwtOptions.Issuer)
    || string.IsNullOrWhiteSpace(jwtOptions.Audience))
{
    throw new InvalidOperationException(
        "Jwt:Issuer và Jwt:Audience không được để trống.");
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var subject = context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                if (!long.TryParse(subject, out var userId))
                {
                    context.Fail("Invalid session.");
                    return;
                }
                var repository = context.HttpContext.RequestServices.GetRequiredService<PianoBeauty.Application.Common.Interfaces.IUserRepository>();
                var user = await repository.GetByIdAsync(userId, context.HttpContext.RequestAborted);
                if (user is null || !user.IsActive
                    || context.Principal?.FindFirst("session_stamp")?.Value != SessionSecurityStamp.Create(user.PasswordHash, jwtSecret)
                    || context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value != user.Role.RoleCode)
                    context.Fail("Session is no longer valid. Please sign in again.");
            }
        };
    });

builder.Services.AddAuthorization(options =>
{
    // Every endpoint is protected by default. Auth login and health check opt out explicitly.
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();
});

// ============================================================
// Swagger / OpenAPI Configuration
// ============================================================
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Version = "v1",
        Title = "PianoBeauty API",
        Description = "PianoBeauty Inventory Management System REST API",
        Contact = new OpenApiContact
        {
            Name = "PianoBeauty Team"
        }
    });

    // Use FullName for schemaId so DTOs with same short name (e.g. BrandDto)
    // in different namespaces don't collide in the generated swagger.json.
    options.CustomSchemaIds(type => type.FullName?.Replace("+", "."));

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Nhập JWT theo format: Bearer {token}"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        [new OpenApiSecurityScheme
        {
            Reference = new OpenApiReference
            {
                Type = ReferenceType.SecurityScheme,
                Id = "Bearer"
            }
        }] = Array.Empty<string>()
    });

    var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
    {
        options.IncludeXmlComments(xmlPath);
    }
});

// ============================================================
// CORS - Allow all origins (Development only)
// ============================================================
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAllDev", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader()
              .SetPreflightMaxAge(TimeSpan.FromHours(1));
    });
});

var app = builder.Build();

// Schema compatibility upgrades must run in every environment. Localhost is
// commonly launched as Production, while these additive columns are required
// by all order-handover queries.
using (var schemaScope = app.Services.CreateScope())
{
    var schemaDb = schemaScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
    if (schemaDb.Database.IsRelational())
    {
        await schemaDb.Database.ExecuteSqlRawAsync(InventoryAuditTaskSchema.CreateSql);
        await schemaDb.Database.ExecuteSqlRawAsync(WarehouseFloorPlanSchema.CreateSql);
        await schemaDb.Database.ExecuteSqlRawAsync(SalesContractOriginalPdfSchema.CreateSql);
    }
    await RepairAssignmentSchema.EnsureAsync(schemaDb);
    await InstrumentSellingPriceSchema.EnsureAsync(schemaDb);
    await OutboundOrderWorkflowDataSchema.EnsureAsync(schemaDb);
    await OutboundOrderPaymentSchema.EnsureAsync(schemaDb);
    await ReportPermissionUpgrade.EnsureAsync(schemaDb);
    var recoveredRepairs = await new DetachedRepairRecovery(schemaDb,
        schemaScope.ServiceProvider.GetRequiredService<PianoBeauty.Application.Common.Interfaces.IRepairPartRepository>())
        .RunAsync();
    if (recoveredRepairs > 0)
        app.Logger.LogInformation("Recovered {Count} repair orders detached by Sale removal", recoveredRepairs);
    var recoveredPicking = await new OutboundPickingRecovery(schemaDb, app.Logger).RunAsync();
    if (recoveredPicking > 0)
        app.Logger.LogInformation("Released {Count} outbound orders blocked by removed repairs", recoveredPicking);
    var recoveredInspectionAssignments = await new OutboundInspectionTechnicianRecovery(schemaDb, app.Logger).RunAsync();
    if (recoveredInspectionAssignments > 0)
        app.Logger.LogInformation("Recovered {Count} outbound inspection technician assignments", recoveredInspectionAssignments);
}

// Prepare development-only compatibility schemas without automatically inserting demo data.
if (app.Environment.IsDevelopment())
{
    using (var scope = app.Services.CreateScope())
    {
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        if (db.Database.IsRelational())
        {
            await db.Database.ExecuteSqlRawAsync(SparePartPurchaseSchema.CreateSql);
            await db.Database.ExecuteSqlRawAsync(InventoryAuditStockSchema.CreateSql);
            await db.Database.ExecuteSqlRawAsync(OperationalStateSchema.CreateSql);
        }
    }
    using var auditScope = app.Services.CreateScope();
    await new InventoryAuditStockUpdater(auditScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>())
        .ReconcileApproved(auditScope.ServiceProvider.GetRequiredService<InventoryAuditStore>(), app.Logger);
}

// ============================================================
// HTTP Request Pipeline
// ============================================================
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "PianoBeauty API V1");
        options.RoutePrefix = "swagger";
    });
}

// Chỉ redirect HTTPS khi server thực sự bind HTTPS endpoint (tránh warning dev)
if (app.Configuration["ASPNETCORE_HTTPS_PORT"] is not null
    || app.Urls.Any(u => u.StartsWith("https://", StringComparison.OrdinalIgnoreCase)))
{
    app.UseHttpsRedirection();
}

// ============================================================
// Global Exception Handling Middleware (Skeleton)
// ============================================================
app.UseMiddleware<PianoBeauty.API.Middleware.GlobalExceptionMiddleware>();

app.UseResponseCompression();
app.UseCors("AllowAllDev");

app.UseAuthentication();
app.UseAuthorization();

app.Use(async (context, next) =>
{
    await next(context);
    if (context.User.Identity?.IsAuthenticated == true
        && context.Request.Path.StartsWithSegments("/api/v1")
        && !context.Request.Path.StartsWithSegments("/api/v1/auth")
        && context.Request.Method is "POST" or "PUT" or "PATCH" or "DELETE"
        && context.Response.StatusCode is >= 200 and < 300)
        context.RequestServices.GetRequiredService<NotificationChangeFeed>().Publish();
});

app.MapControllers();

// Health check endpoint
app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    timestamp = DateTime.UtcNow,
    service = "PianoBeauty API",
    version = "1.0.0"
}))
.WithName("HealthCheck")
.WithTags("Health")
.AllowAnonymous();

app.Run();

public class UtcDateTimeJsonConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        return reader.GetDateTime();
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
    {
        var utc = value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value, DateTimeKind.Utc)
            : value.ToUniversalTime();

        writer.WriteStringValue(utc.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"));
    }
}

public class NullableUtcDateTimeJsonConverter : JsonConverter<DateTime?>
{
    public override DateTime? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null) return null;
        return reader.GetDateTime();
    }

    public override void Write(Utf8JsonWriter writer, DateTime? value, JsonSerializerOptions options)
    {
        if (!value.HasValue)
        {
            writer.WriteNullValue();
            return;
        }

        var utc = value.Value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc)
            : value.Value.ToUniversalTime();

        writer.WriteStringValue(utc.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"));
    }
}
