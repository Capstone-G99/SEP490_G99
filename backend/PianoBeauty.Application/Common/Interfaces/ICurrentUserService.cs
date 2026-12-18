namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Provides the authenticated user's identity to application-layer handlers without
/// referencing <c>HttpContext</c> directly. Implemented in the API layer using the
/// JWT <c>sub</c> claim; in unit tests the abstraction is mocked.
/// </summary>
public interface ICurrentUserService
{
    /// <summary>The authenticated user's <c>UserId</c>, or <c>null</c> if no JWT is attached.</summary>
    long? UserId
    {
        get;
    }

    /// <summary>True when a JWT is attached and the user id can be resolved.</summary>
    bool IsAuthenticated
    {
        get;
    }
}
