using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using System.Net;
using System.Text.Json;

namespace PianoBeauty.API.Middleware
{
    /// <summary>
    /// Global Exception Handling Middleware (Skeleton).
    /// Catches all unhandled exceptions and returns a consistent JSON error response.
    /// </summary>
    public class GlobalExceptionMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<GlobalExceptionMiddleware> _logger;

        public GlobalExceptionMiddleware(
            RequestDelegate next,
            ILogger<GlobalExceptionMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (Exception ex)
            {
                if (ex is OperationCanceledException || ex is TaskCanceledException)
                {
                    _logger.LogInformation("Request was canceled by the client.");
                    context.Response.StatusCode = 499; // Client Closed Request
                    return;
                }

                _logger.LogError(ex, "Unhandled exception occurred: {Message}", ex.Message);
                await HandleExceptionAsync(context, ex);
            }
        }

        private static async Task HandleExceptionAsync(HttpContext context, Exception exception)
        {
            context.Response.ContentType = "application/json";
            context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            if (exception is PianoBeauty.Domain.BusinessRuleException or Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException)
            {
                context.Response.StatusCode = StatusCodes.Status409Conflict;
            }

            if (exception is Microsoft.EntityFrameworkCore.DbUpdateException && exception.InnerException is MySqlConnector.MySqlException { Number: 1062 })
            {
                context.Response.StatusCode = StatusCodes.Status409Conflict;
            }

            var response = new
            {
                statusCode = context.Response.StatusCode,
                message = context.Response.StatusCode == StatusCodes.Status409Conflict
                    ? exception is PianoBeauty.Domain.BusinessRuleException ? exception.Message : "Dữ liệu đã thay đổi, vui lòng tải lại và thử lại."
                    : "An internal server error occurred.",
                detailed = exception.Message,
                traceId = context.TraceIdentifier
            };

            var json = JsonSerializer.Serialize(response, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            });

            await context.Response.WriteAsync(json);
        }
    }

    /// <summary>
    /// Extension method to register the middleware in the request pipeline.
    /// </summary>
    public static class GlobalExceptionMiddlewareExtensions
    {
        public static IApplicationBuilder UseGlobalExceptionMiddleware(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<GlobalExceptionMiddleware>();
        }
    }
}
