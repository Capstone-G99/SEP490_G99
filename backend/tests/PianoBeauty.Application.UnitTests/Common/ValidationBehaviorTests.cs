using FluentAssertions;
using FluentValidation;
using FluentValidation.Results;
using MediatR;
using Moq;
using PianoBeauty.Application.Common.Behaviors;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.UnitTests.Common;

/// <summary>
/// Tests for <see cref="ValidationBehavior{TRequest,TResponse}"/> — confirms
/// the pipeline only short-circuits when the response shape is <see cref="Result{T}"/>.
/// For non-Result responses the pipeline re-throws <see cref="ValidationException"/>
/// so controllers / handlers can decide how to surface the error.
/// </summary>
public sealed class ValidationBehaviorTests
{
    private static RequestHandlerDelegate<TResponse> Next<TResponse>(TResponse response) =>
        () => Task.FromResult(response);

    [Fact]
    public async Task Handle_PassesThrough_WhenNoValidatorRegistered()
    {
        var sut = new ValidationBehavior<SampleRequest, Result<string>>(Array.Empty<IValidator<SampleRequest>>());

        var result = await sut.Handle(new SampleRequest(), Next(Result<string>.Success("ok")), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().Be("ok");
    }

    [Fact]
    public async Task Handle_ReturnsResultFailure_WhenResponseIsResultT()
    {
        var failures = new List<ValidationFailure> { new("Name", "must not be empty") };
        var validator = new Mock<IValidator<SampleRequest>>();
        validator
            .Setup(v => v.ValidateAsync(It.IsAny<ValidationContext<SampleRequest>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult(failures));

        var sut = new ValidationBehavior<SampleRequest, Result<string>>(new[] { validator.Object });

        var result = await sut.Handle(new SampleRequest(), Next(Result<string>.Success("ignored")), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain("must not be empty");
    }

    [Fact]
    public async Task Handle_ThrowsValidationException_WhenResponseIsNotResultT()
    {
        var failures = new List<ValidationFailure> { new("Name", "must not be empty") };
        var validator = new Mock<IValidator<NonResultResponse>>();
        validator
            .Setup(v => v.ValidateAsync(It.IsAny<ValidationContext<NonResultResponse>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult(failures));

        var sut = new ValidationBehavior<NonResultResponse, NonResultResponse>(new[] { validator.Object });

        var act = async () => await sut.Handle(
            new NonResultResponse(),
            Next(new NonResultResponse()),
            CancellationToken.None);

        await act.Should().ThrowAsync<ValidationException>();
    }

    public sealed record SampleRequest : IRequest<Result<string>>;
    public sealed record NonResultResponse : IRequest<NonResultResponse>;
}
