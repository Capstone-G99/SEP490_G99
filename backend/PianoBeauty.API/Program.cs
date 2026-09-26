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

var builder = WebApplication.CreateBuilder(args);

// ============================================================
// Database Configuration - Entity Framework Core + MySQL
// ============================================================
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

builder.Services.AddDbContext<PianoBeautyDbContext>(options =>
{
    options.UseMySql(
        connectionString,
        ServerVersion.AutoDetect(connectionString),
        mysqlOptions =>
        {
            mysqlOptions.EnableRetryOnFailure(
                maxRetryCount: 5,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorNumbersToAdd: null);
        });
});

// ============================================================
// Application & Infrastructure Services
// ============================================================
builder.Services.AddApplicationServices();
builder.Services.AddInfrastructure();

// ============================================================
// MVC / Web API Configuration
// ============================================================
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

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
              .AllowAnyHeader();
    });
});

var app = builder.Build();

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

app.UseCors("AllowAllDev");

app.UseAuthorization();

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
.WithTags("Health");

app.Run();
