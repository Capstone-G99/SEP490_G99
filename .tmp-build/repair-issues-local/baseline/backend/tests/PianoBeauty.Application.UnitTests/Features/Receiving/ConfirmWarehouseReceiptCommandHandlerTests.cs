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
/// Unit tests for <see cref="ConfirmWarehouseReceiptCommandHandler"/> — UC-58A:
///   - Only a Business Owner / ADMIN may confirm the receipt (401 / 403)
///   - The receiving record must exist (404)
///   - The record must be waiting for the warehouse confirmation (409)
///   - Confirming is idempotent once the record is completed
///   - Confirming moves the record to <c>Completed</c>
/// </summary>
public sealed class ConfirmWarehouseReceiptCommandHandlerTests
{
    private const long OwnerId = 1;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Loose);
    private readonly Mock<IBatchRepository> _batches = new(MockBehavior.Loose);
    private readonly Mock<IUserRepository> _users = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly ConfirmWarehouseReceiptCommandHandler _sut;

    public ConfirmWarehouseReceiptCommandHandlerTests()
    {
        _uow.Setup(u => u.ReceivingRecords).Returns(_receivingRecords.Object);
        _uow.Setup(u => u.Batches).Returns(_batches.Object);

        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> op, CancellationToken ct) => op(ct));

        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(OwnerId);

        _receivingRecords.Setup(r => r.UpdateAsync(
                It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _receivingRecords.Setup(r => r.GetByBatchIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<ReceivingRecord>());

        _sut = new ConfirmWarehouseReceiptCommandHandler(
            _uow.Object, _users.Object, _currentUser.Object);
    }

    private static User BuildUser(long id, string roleCode, bool isActive = true) => new()
    {
        UserId = id,
        Username = $"user{id}",
        FullName = $"User {id}",
        PasswordHash = "!hash!",
        RoleId = roleCode.GetHashCode(),
        IsActive = isActive,
        Role = new Role { RoleId = roleCode.GetHashCode(), RoleCode = roleCode, RoleName = roleCode }
    };

    private void SetupActor(User? actor) =>
        _users.Setup(u => u.GetByIdAsync(OwnerId, It.IsAny<CancellationToken>())).ReturnsAsync(actor);

    private void SetupRecord(ReceivingRecord? record) =>
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);

    private static ReceivingRecord BuildRecord(string status) => new()
    {
        ReceivingRecordId = 1,
        ReceivingCode = "RCV-20261105-0001",
        Status = status,
        CreatedBy = OwnerId,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
        Instruments = new List<ReceivingInstrument>()
    };

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_Returns403_WhenActorIsNotABusinessOwner()
    {
        SetupActor(BuildUser(OwnerId, "WAREHOUSE_STAFF"));

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(403);
    }

    [Fact]
    public async Task Handle_Returns404_WhenReceivingRecordDoesNotExist()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupRecord(null);

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns409_WhenTheRecordIsNotWaitingForConfirmation()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupRecord(BuildRecord(ReceivingRecordStatus.InTransitToWarehouse));

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task Handle_CompletesTheRecord_WhenTheOwnerConfirmsTheReceipt()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        var record = BuildRecord(ReceivingRecordStatus.AwaitingWarehouseConfirmation);
        SetupRecord(record);

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be(ReceivingRecordStatus.Completed);
        record.Status.Should().Be(ReceivingRecordStatus.Completed);
        _receivingRecords.Verify(
            r => r.UpdateAsync(record, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task Handle_IsIdempotent_WhenTheRecordIsAlreadyCompleted()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupRecord(BuildRecord(ReceivingRecordStatus.Completed));

        var result = await _sut.Handle(new ConfirmWarehouseReceiptCommand(1), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be(ReceivingRecordStatus.Completed);
        _receivingRecords.Verify(
            r => r.UpdateAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }
}
