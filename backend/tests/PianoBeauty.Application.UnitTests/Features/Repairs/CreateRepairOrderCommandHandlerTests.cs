using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

/// <summary>
/// Unit tests for <see cref="CreateRepairOrderCommandHandler"/> — covers
/// KAN-30 §3 business rules:
///   - Instrument must exist
///   - Instrument.Condition must be "USED"
///   - Instrument must not be SOLD or SCRAPPED
///   - Technician must exist and be active
///   - Successful create returns status "PENDING" with statusCode 201
/// </summary>
public sealed class CreateRepairOrderCommandHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _repairOrderRepository = new(MockBehavior.Strict);
    private readonly Mock<IInstrumentRepository> _instrumentRepository = new(MockBehavior.Strict);
    private readonly Mock<IUserRepository> _userRepository = new(MockBehavior.Strict);
    private readonly CreateRepairOrderCommandHandler _sut;

    public CreateRepairOrderCommandHandlerTests()
    {
        _sut = new CreateRepairOrderCommandHandler(
            _repairOrderRepository.Object,
            _instrumentRepository.Object,
            _userRepository.Object);
    }

    private static CreateRepairOrderCommand ValidCommand() =>
        new(new CreateRepairOrderDto
        {
            InstrumentId = 10,
            TechnicianId = 2,
            Notes = "Hammer felt worn"
        });

    private Instrument BuildInstrument(string condition, string status) => new()
    {
        InstrumentId = 10,
        Condition = condition,
        Status = status,
        InventoryNumber = "INV-0001"
    };

    private User BuildTechnician(bool isActive = true) => new()
    {
        UserId = 2,
        Username = "tech01",
        IsActive = isActive,
        Role = new Role { RoleCode = "REPAIR_TECHNICIAN" }
    };

    [Fact]
    public async Task Handle_Returns404_WhenInstrumentDoesNotExist()
    {
        _instrumentRepository
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync((Instrument?)null);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("instrument");
        _repairOrderRepository.VerifyNoOtherCalls();
        _userRepository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_Returns409_WhenInstrumentConditionIsNotUsed()
    {
        _instrumentRepository
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync(BuildInstrument(condition: "NEW", status: "AVAILABLE"));

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("USED");
    }

    [Theory]
    [InlineData("SOLD")]
    [InlineData("SCRAPPED")]
    public async Task Handle_Returns409_WhenInstrumentIsSoldOrScrapped(string status)
    {
        _instrumentRepository
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync(BuildInstrument(condition: "USED", status: status));

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task Handle_Returns404_WhenTechnicianIsMissingOrInactive()
    {
        _instrumentRepository
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync(BuildInstrument("USED", "AVAILABLE"));

        _userRepository
            .Setup(r => r.GetByIdAsync(2, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildTechnician(isActive: false));

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _repairOrderRepository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_CreatesPendingOrderAndReturns201_OnHappyPath()
    {
        var instrument = BuildInstrument("USED", "AVAILABLE");
        var technician = BuildTechnician();
        _instrumentRepository
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync(instrument);
        _userRepository
            .Setup(r => r.GetByIdAsync(2, It.IsAny<CancellationToken>()))
            .ReturnsAsync(technician);

        RepairOrder? persisted = null;
        _repairOrderRepository
            .Setup(r => r.AddAsync(It.IsAny<RepairOrder>(), It.IsAny<CancellationToken>()))
            .Callback<RepairOrder, CancellationToken>((order, _) =>
            {
                order.RepairOrderId = 42;
                persisted = order;
            })
            .ReturnsAsync((RepairOrder o, CancellationToken _) => o);

        var hydrated = new RepairOrder
        {
            RepairOrderId = 42,
            InstrumentId = 10,
            TechnicianId = 2,
            Status = "PENDING",
            Notes = "Hammer felt worn",
            Instrument = instrument,
            Technician = technician
        };
        _repairOrderRepository
            .Setup(r => r.GetByIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(hydrated);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(201);
        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("PENDING");
        result.Data.RepairOrderId.Should().Be(42);
        result.Data.InventoryNumber.Should().Be("INV-0001");

        persisted.Should().NotBeNull();
        persisted!.Status.Should().Be("PENDING");
        persisted.Notes.Should().Be("Hammer felt worn");
    }
}