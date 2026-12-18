using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.Commands;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inspections;

/// <summary>
/// Unit tests for <see cref="CreateInspectionCommandHandler"/> — covers
/// KAN-28 §3 business rules:
///   - Instrument must exist
///   - Inspector (User) must exist and be active
///   - Successful create returns 201 with InspectionType / Result normalised to UPPERCASE
/// </summary>
public sealed class CreateInspectionCommandHandlerTests
{
    private readonly Mock<IInspectionRepository> _inspectionRepository = new(MockBehavior.Strict);
    private readonly CreateInspectionCommandHandler _sut;

    public CreateInspectionCommandHandlerTests()
    {
        _sut = new CreateInspectionCommandHandler(_inspectionRepository.Object);
    }

    private static CreateInspectionCommand ValidCommand() =>
        new(new CreateInspectionDto
        {
            InstrumentId = 10,
            InspectorId = 2,
            InspectionType = "pre-repair",
            Result = "passed",
            InspectionDate = DateTime.UtcNow,
            Notes = "Looking good"
        });

    [Fact]
    public async Task Handle_Returns404_WhenInstrumentDoesNotExist()
    {
        _inspectionRepository
            .Setup(r => r.InstrumentExistsAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("instrument");
        // The handler should bail before touching User or Add paths.
        _inspectionRepository.Verify(
            r => r.UserExistsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _inspectionRepository.Verify(
            r => r.AddAsync(It.IsAny<Inspection>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenInspectorDoesNotExist()
    {
        _inspectionRepository
            .Setup(r => r.InstrumentExistsAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _inspectionRepository
            .Setup(r => r.UserExistsAsync(2, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("inspector");
        _inspectionRepository.Verify(
            r => r.AddAsync(It.IsAny<Inspection>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_NormalisesTypeAndResultToUpperCase_OnHappyPath()
    {
        Inspection? persisted = null;
        _inspectionRepository
            .Setup(r => r.InstrumentExistsAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _inspectionRepository
            .Setup(r => r.UserExistsAsync(2, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _inspectionRepository
            .Setup(r => r.AddAsync(It.IsAny<Inspection>(), It.IsAny<CancellationToken>()))
            .Callback<Inspection, CancellationToken>((i, _) => persisted = i)
            .ReturnsAsync((Inspection i, CancellationToken _) =>
            {
                i.InspectionId = 99;
                return i;
            });
        _inspectionRepository
            .Setup(r => r.GetByIdAsync(99, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => new Inspection
            {
                InspectionId = 99,
                InstrumentId = 10,
                InspectorId = 2,
                InspectionType = "PRE-REPAIR",
                Result = "PASSED",
                InspectionDate = DateTime.UtcNow,
                Notes = "Looking good",
                Instrument = new Instrument { InventoryNumber = "INV-0001" },
                Inspector = new User { Username = "inspector01" }
            });

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(201);
        result.IsSuccess.Should().BeTrue();
        persisted.Should().NotBeNull();
        persisted!.InspectionType.Should().Be("PRE-REPAIR");
        persisted.Result.Should().Be("PASSED");
        persisted.Notes.Should().Be("Looking good");
        result.Data!.InspectionType.Should().Be("PRE-REPAIR");
    }
}
