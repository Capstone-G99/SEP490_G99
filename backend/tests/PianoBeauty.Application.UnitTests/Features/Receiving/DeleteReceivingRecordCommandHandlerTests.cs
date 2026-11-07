using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="DeleteReceivingRecordCommandHandler"/> — rollback of
/// a partially-created receiving record:
///   - Only an authenticated user may delete (401)
///   - The record must exist (404)
///   - Only a record still in <c>Draft</c> can be deleted (409)
///   - A record whose instruments were already materialised into the warehouse
///     must not be deleted (409)
///   - Deleting a Draft record removes its lines and the header
/// </summary>
public sealed class DeleteReceivingRecordCommandHandlerTests
{
    private const long OwnerId = 1;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Loose);
    private readonly Mock<IReceivingInstrumentRepository> _receivingInstruments = new(MockBehavior.Loose);
    private readonly Mock<IReceivingQuantityEntryRepository> _quantityEntries = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly DeleteReceivingRecordCommandHandler _sut;

    public DeleteReceivingRecordCommandHandlerTests()
    {
        _uow.Setup(u => u.ReceivingRecords).Returns(_receivingRecords.Object);
        _uow.Setup(u => u.ReceivingInstruments).Returns(_receivingInstruments.Object);
        _uow.Setup(u => u.ReceivingQuantityEntries).Returns(_quantityEntries.Object);

        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> op, CancellationToken ct) => op(ct));

        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(OwnerId);

        _receivingInstruments.Setup(r => r.RemoveRangeAsync(
                It.IsAny<IEnumerable<ReceivingInstrument>>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _quantityEntries.Setup(r => r.RemoveRangeAsync(
                It.IsAny<IEnumerable<ReceivingQuantityEntry>>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _receivingRecords.Setup(r => r.RemoveAsync(
                It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        _sut = new DeleteReceivingRecordCommandHandler(_uow.Object, _currentUser.Object);
    }

    private void SetupRecord(ReceivingRecord? record) =>
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);

    private static ReceivingRecord BuildRecord(string status, bool materialised = false) => new()
    {
        ReceivingRecordId = 1,
        ReceivingCode = "RCV-20261105-0001",
        Status = status,
        CreatedBy = OwnerId,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
        Instruments = materialised
            ? new List<ReceivingInstrument>
            {
                new() { ReceivingInstrumentId = 1, MaterialisedInstrumentId = 99, SerialNumber = "SN-1" }
            }
            : new List<ReceivingInstrument>
            {
                new() { ReceivingInstrumentId = 1, SerialNumber = "SN-1" }
            }
    };

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(new DeleteReceivingRecordCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_Returns404_WhenTheRecordDoesNotExist()
    {
        SetupRecord(null);

        var result = await _sut.Handle(new DeleteReceivingRecordCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Theory]
    [InlineData(ReceivingRecordStatus.PendingPlacement)]
    [InlineData(ReceivingRecordStatus.InTransitToWarehouse)]
    [InlineData(ReceivingRecordStatus.AwaitingWarehouseConfirmation)]
    [InlineData(ReceivingRecordStatus.Completed)]
    public async Task Handle_Returns409_WhenTheRecordIsNoLongerDraft(string status)
    {
        SetupRecord(BuildRecord(status));

        var result = await _sut.Handle(new DeleteReceivingRecordCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _receivingRecords.Verify(
            r => r.RemoveAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns409_WhenAnInstrumentWasAlreadyMaterialised()
    {
        SetupRecord(BuildRecord(ReceivingRecordStatus.Draft, materialised: true));

        var result = await _sut.Handle(new DeleteReceivingRecordCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _receivingRecords.Verify(
            r => r.RemoveAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_DeletesTheDraftRecordAndItsLines()
    {
        var record = BuildRecord(ReceivingRecordStatus.Draft);
        SetupRecord(record);

        var result = await _sut.Handle(new DeleteReceivingRecordCommand(1), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        _receivingInstruments.Verify(
            r => r.RemoveRangeAsync(It.IsAny<IEnumerable<ReceivingInstrument>>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _receivingRecords.Verify(
            r => r.RemoveAsync(It.Is<ReceivingRecord>(x => x.ReceivingRecordId == 1), It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
