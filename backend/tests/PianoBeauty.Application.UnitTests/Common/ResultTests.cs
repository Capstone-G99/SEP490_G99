using FluentAssertions;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.UnitTests.Common;

/// <summary>
/// Smoke tests for the <see cref="Result"/> / <see cref="Result{T}"/> factory
/// methods — every controller in the codebase routes HTTP codes through these
/// helpers, so a single regression here breaks the whole API envelope.
/// </summary>
public sealed class ResultTests
{
    [Fact]
    public void Success_DefaultsTo200()
    {
        var r = Result.Success();

        r.IsSuccess.Should().BeTrue();
        r.StatusCode.Should().Be(200);
        r.Error.Should().BeNull();
    }

    [Fact]
    public void Success_WithCustomStatusCode()
    {
        var r = Result.Success(204);

        r.StatusCode.Should().Be(204);
    }

    [Fact]
    public void Failure_DefaultsTo400()
    {
        var r = Result.Failure("oops");

        r.IsSuccess.Should().BeFalse();
        r.StatusCode.Should().Be(400);
        r.Error.Should().Be("oops");
    }

    [Fact]
    public void FailureT_CarriesErrorAndCustomCode()
    {
        var r = Result<int>.Failure("missing", 404);

        r.IsSuccess.Should().BeFalse();
        r.StatusCode.Should().Be(404);
        r.Data.Should().Be(0);
    }

    [Fact]
    public void SuccessT_ExposesPayload()
    {
        var r = Result<int>.Success(42);

        r.IsSuccess.Should().BeTrue();
        r.StatusCode.Should().Be(200);
        r.Data.Should().Be(42);
    }

    [Fact]
    public void SuccessT_WithCustomStatusCode()
    {
        var r = Result<string>.Success("created", 201);

        r.StatusCode.Should().Be(201);
        r.Data.Should().Be("created");
    }
}
