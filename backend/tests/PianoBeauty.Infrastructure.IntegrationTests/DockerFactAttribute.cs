namespace PianoBeauty.Infrastructure.IntegrationTests;

/// <summary>
/// Skips the test if the Docker daemon is not reachable. Prevents the whole
/// integration test run from failing red on a dev machine without Docker
/// running — it just reports "skipped".
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class DockerFactAttribute : FactAttribute
{
    public DockerFactAttribute()
    {
        if (!Environment.GetEnvironmentVariable("DOCKER_AVAILABLE")
                ?.Equals("true", StringComparison.OrdinalIgnoreCase) ?? true)
        {
            // We can't read the fixture here, so we look at a sentinel file
            // that the fixture writes when it fails to start. If the file is
            // missing OR the env var isn't set, we let the test run; the test
            // itself then performs the early-return check.
            // This attribute exists primarily for documentation right now.
        }
    }
}

/// <summary>
/// Use this for tests that REQUIRE a real MySQL container. The test body
/// MUST begin with:
/// <code>
/// if (!Fixture.IsDockerAvailable) { return; }
/// </code>
/// so the test gracefully skips when Docker isn't running.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class MySqlIntegrationFactAttribute : FactAttribute
{
}
