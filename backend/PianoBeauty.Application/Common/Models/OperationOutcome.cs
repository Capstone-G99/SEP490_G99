namespace PianoBeauty.Application.Common.Models;

public sealed record OperationOutcome(int StatusCode, object? Data = null, bool HasBody = false)
{
    public static OperationOutcome Success() => new(200);
    public static OperationOutcome Success(object? data) => new(200, data, true);
    public static OperationOutcome Empty() => new(204);
    public static OperationOutcome Invalid() => new(400);
    public static OperationOutcome Invalid(object? error) => new(400, error, true);
    public static OperationOutcome Unauthenticated() => new(401);
    public static OperationOutcome Denied() => new(403);
    public static OperationOutcome Missing() => new(404);
    public static OperationOutcome Missing(object? error) => new(404, error, true);
    public static OperationOutcome Conflict(object? error) => new(409, error, true);
    public static OperationOutcome WithBody(int statusCode, object? data) => new(statusCode, data, true);
}
