using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

/// <summary>
/// Unit tests for <see cref="CompleteRepairCommandHandler"/> — covers
/// KAN-32 §3 lifecycle rules:
///   - Only IN_PROGRESS orders can be completed (409 otherwise)
///   - completionDate must be &gt;= startDate (400 otherwise)
///   - On success, status -> COMPLETED, completionDate is set, cost is recalculated
/// </summary>
public sealed class CompleteRepairCommandHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _repairOrderRepository = new(MockBehavior.Strict);
    private readonly Mock<IInstrumentRepository> _instrumentRepository = new();
    private readonly Mock<IRepairDetailRepository> _repairDetailRepository = new();
    private readonly Mock<IOutboundOrderRepository> _outboundOrderRepository = new();
    private readonly Mock<IOrderHandoverRepository> _orderHandoverRepository = new();
    private readonly CompleteRepairCommandHandler _sut;

    public CompleteRepairCommandHandlerTests()
    {
        _repairDetailRepository.Setup(r => r.GetAllAsync(It.IsAny<long?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairDetail>());
        _outboundOrderRepository.Setup(r => r.GetAllAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<OutboundOrder>());
        _sut = new CompleteRepairCommandHandler(
            _repairOrderRepository.Object,
            _instrumentRepository.Object,
            _repairDetailRepository.Object,
            _outboundOrderRepository.Object,
            _orderHandoverRepository.Object);
    }

    private static CompleteRepairCommand Command(DateTime? completionDate = null) =>
        new(1, new CompleteRepairDto
        {
            CompletionDate = completionDate,
            Notes = "Ready for re-inspection"
        });

    private static RepairOrder BuildOrder(string status, DateTime? startDate) => new()
    {
        RepairOrderId = 1,
        InstrumentId = 10,
        TechnicianId = 2,
        Status = status,
        StartDate = startDate,
        Instrument = new Instrument { InstrumentId = 10, InventoryNumber = "INV-0001" },
        Technician = new User { UserId = 2, Username = "tech01" }
    };

    [Fact]
    public async Task Handle_Returns404_WhenOrderDoesNotExist()
    {
        _repairOrderRepository
            .Setup(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairOrder?)null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _repairOrderRepository.Verify(
            r => r.UpdateAndRecalculateCostAsync(It.IsAny<RepairOrder>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Theory]
    [InlineData("PENDING")]
    [InlineData("IN_PROGRESS")]
    [InlineData("COMPLETED")]
    [InlineData("CANCELLED")]
    public async Task Handle_Returns409_WhenOrderIsNotPendingQa(string status)
    {
        _repairOrderRepository
            .Setup(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildOrder(status, DateTime.UtcNow.AddHours(-1)));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("Chỉ đơn chờ QC");
    }

    [Fact]
    public async Task Handle_Returns400_WhenCompletionDatePrecedesStartDate()
    {
        var startDate = DateTime.UtcNow.AddHours(-2);
        _repairOrderRepository
            .Setup(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildOrder("PENDING_QA", startDate));

        var completionDate = startDate.AddMinutes(-1);
        var result = await _sut.Handle(Command(completionDate), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain("Completion date");
    }

    [Fact]
    public async Task Handle_CompletesOrderAndRecalculatesCost_OnHappyPath()
    {
        var order = BuildOrder("PENDING_QA", DateTime.UtcNow.AddHours(-2));
        _repairOrderRepository
            .SetupSequence(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order)
            .ReturnsAsync(order);

        _repairOrderRepository
            .Setup(r => r.UpdateAndRecalculateCostAsync(order, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        order.Status.Should().Be("COMPLETED");
        order.CompletionDate.Should().NotBeNull();
        _repairOrderRepository.Verify(
            r => r.UpdateAndRecalculateCostAsync(order, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task Handle_DefaultsCompletionDateToNow_WhenCallerOmitsIt()
    {
        var order = BuildOrder("PENDING_QA", DateTime.UtcNow.AddHours(-2));
        _repairOrderRepository
            .SetupSequence(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order)
            .ReturnsAsync(order);

        _repairOrderRepository
            .Setup(r => r.UpdateAndRecalculateCostAsync(order, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var before = DateTime.UtcNow;
        var result = await _sut.Handle(Command(completionDate: null), CancellationToken.None);
        var after = DateTime.UtcNow;

        result.IsSuccess.Should().BeTrue();
        order.CompletionDate.Should().NotBeNull();
        order.CompletionDate!.Value.Should().BeOnOrAfter(before).And.BeOnOrBefore(after);
    }

    [Fact]
    public async Task Handle_PreservesExistingNotes_WhenCallerDoesNotProvideAny()
    {
        var order = BuildOrder("PENDING_QA", DateTime.UtcNow.AddHours(-2));
        order.Notes = "Original notes";
        _repairOrderRepository
            .SetupSequence(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order)
            .ReturnsAsync(order);
        _repairOrderRepository
            .Setup(r => r.UpdateAndRecalculateCostAsync(order, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        await _sut.Handle(
            new CompleteRepairCommand(1, new CompleteRepairDto { CompletionDate = null, Notes = null }),
            CancellationToken.None);

        order.Notes.Should().Be("Original notes");
    }

    [Fact]
    public async Task Handle_MakesRepairedInstrumentAvailableForOutbound()
    {
        var instrumentRepo = new Mock<IInstrumentRepository>();
        var sut = new CompleteRepairCommandHandler(
            _repairOrderRepository.Object,
            instrumentRepo.Object,
            _repairDetailRepository.Object,
            _outboundOrderRepository.Object,
            _orderHandoverRepository.Object);

        var instrument = new Instrument { InstrumentId = 10, Condition = "Used", Status = "Under-repair" };
        var order = BuildOrder("PENDING_QA", DateTime.UtcNow.AddHours(-2));

        _repairOrderRepository
            .SetupSequence(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order)
            .ReturnsAsync(order);

        _repairOrderRepository
            .Setup(r => r.UpdateAndRecalculateCostAsync(order, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        instrumentRepo
            .Setup(r => r.GetByIdAsync(10))
            .ReturnsAsync(instrument);

        instrumentRepo
            .Setup(r => r.UpdateAsync(instrument, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await sut.Handle(Command(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        instrument.Condition.Should().Be("Repaired");
        instrument.Status.Should().Be("Available");
    }
}
