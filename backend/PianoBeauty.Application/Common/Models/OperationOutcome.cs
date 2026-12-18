namespace PianoBeauty.Application.Common.Models;

public sealed record OperationOutcome(int StatusCode, object? Data = null, bool HasBody = false)
{
    public static OperationOutcome Success()
    {
        return new(200);
    }
    public static OperationOutcome Success(object? data)
    {
        return new(200, data, true);
    }
    public static OperationOutcome Empty()
    {
        return new(204);
    }
    public static OperationOutcome Invalid()
    {
        return new(400);
    }
    public static OperationOutcome Invalid(object? error)
    {
        return new(400, error, true);
    }
    public static OperationOutcome Unauthenticated()
    {
        return new(401);
    }
    public static OperationOutcome Denied()
    {
        return new(403);
    }
    public static OperationOutcome Missing()
    {
        return new(404);
    }
    public static OperationOutcome Missing(object? error)
    {
        return new(404, error, true);
    }
    public static OperationOutcome Conflict(object? error)
    {
        return new(409, error, true);
    }
    public static OperationOutcome WithBody(int statusCode, object? data)
    {
        return new(statusCode, data, true);
    }
}
