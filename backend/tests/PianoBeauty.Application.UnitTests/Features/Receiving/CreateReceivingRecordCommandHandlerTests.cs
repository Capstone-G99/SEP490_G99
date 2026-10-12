using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="CreateReceivingRecordCommandHandler"/> — covers
/// UC-57 rules:
///   - Caller must be authenticated (401)
///   - Warehouse is mandatory and must exist (404)
///   - Optional Supplier / Batch must exist when supplied (404)
///   - ReceivingCode is generated server-side as RCV-yyyyMMdd-NNNN
///   - New records always start in Draft status with the caller's user id
/// </summary>
public sealed class CreateReceivingRecordHandlerTests
{
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Strict);
    private readonly Mock<IBatchRepository> _batches = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Strict);
    private readonly CreateReceivingRecordCommandHandler _sut;

    public CreateReceivingRecordHandlerTests()
    {
        _sut = new CreateReceivingRecordCommandHandler(
            _receivingRecords.Object, _batches.Object, _currentUser.Object);
    }

    private void Authenticate(long userId = 7)
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(userId);
    }

    /// <summary>
    /// The handler re-reads the aggregate after inserting so the response can
    /// carry SupplierName / WarehouseName / CreatedByUsername. Return the same
    /// instance that AddAsync persisted, with the display names attached.
    /// </summary>
    private void SetupHydratedRead(long recordId) =>
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(recordId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) =>
            {
                var persisted = Persisted;
                return persisted is null
                    ? null
                    : new ReceivingRecord
                    {
                        ReceivingRecordId = persisted.ReceivingRecordId,
                        ReceivingCode = persisted.ReceivingCode,
                        SupplierId = persisted.SupplierId,
                        BatchId = persisted.BatchId,
                        WarehouseId = persisted.WarehouseId,
                        Notes = persisted.Notes,
                        Status = persisted.Status,
                        CreatedBy = persisted.CreatedBy,
                        ReceivedDate = persisted.ReceivedDate,
                        CreatedAt = persisted.CreatedAt,
                        UpdatedAt = persisted.UpdatedAt,
                        Supplier = persisted.SupplierId.HasValue
                            ? new Supplier { SupplierId = persisted.SupplierId.Value, SupplierName = "Acme Pianos" }
                            : null,
                        Warehouse = new Warehouse
                        {
                            WarehouseId = persisted.WarehouseId,
                            WarehouseName = "Main Warehouse"
                        },
                        CreatedByUser = new User
                        {
                            UserId = persisted.CreatedBy,
                            Username = "wh.manager"
                        }
                    };
            });

    /// <summary>The entity handed to <c>AddAsync</c> by the handler.</summary>
    private ReceivingRecord? Persisted { get; set; }

    private static CreateReceivingRecordCommand ValidCommand(
        long? supplierId = 3,
        long? batchId = 4) =>
        new(new CreateReceivingRecordDto
        {
            SupplierId = supplierId,
            BatchId = batchId,
            WarehouseId = 1,
            Notes = "  Shipment from vendor  ",
            ReceivedDate = null
        });

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        result.IsSuccess.Should().BeFalse();
        _receivingRecords.Verify(
            r => r.WarehouseExistsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _receivingRecords.Verify(
            r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenWarehouseDoesNotExist()
    {
        Authenticate();
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("kho");
        _receivingRecords.Verify(
            r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenSupplierDoesNotExist()
    {
        Authenticate();
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.SupplierExistsAsync(3, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("cung cấp");
        _receivingRecords.Verify(
            r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenBatchDoesNotExist()
    {
        Authenticate();
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.SupplierExistsAsync(3, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.BatchExistsAsync(4, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("lô hàng");
        _receivingRecords.Verify(
            r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_SkipsOptionalLookups_WhenSupplierAndBatchAreOmitted()
    {
        Authenticate();
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _receivingRecords
            .Setup(r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ReceivingRecord r, CancellationToken _) =>
            {
                r.ReceivingRecordId = 42;
                r.CreatedAt = DateTime.UtcNow;
                r.UpdatedAt = DateTime.UtcNow;
                Persisted = r;
                return r;
            });

        SetupHydratedRead(42);

        var result = await _sut.Handle(
            ValidCommand(supplierId: null, batchId: null), CancellationToken.None);

        result.StatusCode.Should().Be(201);
        _receivingRecords.Verify(
            r => r.SupplierExistsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _receivingRecords.Verify(
            r => r.BatchExistsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_GeneratesCodeAndStartsInInspecting_OnHappyPath()
    {
        Authenticate(userId: 7);
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.SupplierExistsAsync(3, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.BatchExistsAsync(4, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        // 5 records already exist for today, so this one must become 0006.
        _receivingRecords
            .Setup(r => r.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(5);

        var batch = new Batch { BatchId = 4, Status = "AwaitingDelivery" };
        _batches.Setup(b => b.GetByIdAsync(4)).ReturnsAsync(batch);
        _batches.Setup(b => b.UpdateAsync(It.IsAny<Batch>())).Returns(Task.CompletedTask);

        ReceivingRecord? persisted = null;
        _receivingRecords
            .Setup(r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Callback<ReceivingRecord, CancellationToken>((rec, _) => persisted = rec)
            .ReturnsAsync((ReceivingRecord rec, CancellationToken _) =>
            {
                rec.ReceivingRecordId = 42;
                rec.CreatedAt = DateTime.UtcNow;
                rec.UpdatedAt = DateTime.UtcNow;
                Persisted = rec;
                return rec;
            });

        SetupHydratedRead(42);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(201);
        result.IsSuccess.Should().BeTrue();
        result.Data!.ReceivingRecordId.Should().Be(42);
        result.Data.SupplierName.Should().Be("Acme Pianos");
        result.Data.WarehouseName.Should().Be("Main Warehouse");
        result.Data.CreatedByUsername.Should().Be("wh.manager");

        persisted.Should().NotBeNull();
        persisted!.ReceivingCode.Should().MatchRegex(@"^RCV-\d{8}-\d{4}$");
        persisted.ReceivingCode.Should().EndWith("-0006");
        persisted.Status.Should().Be("Draft");
        persisted.CreatedBy.Should().Be(7);
        persisted.WarehouseId.Should().Be(1);
        persisted.SupplierId.Should().Be(3);
        persisted.BatchId.Should().Be(4);
        persisted.Notes.Should().Be("Shipment from vendor");
        result.Data!.Status.Should().Be("Draft");
        result.Data.Instruments.Should().BeEmpty();

        batch.Status.Should().Be(PurchaseOrderReceivingStatus.AwaitingReceiving);
        _batches.Verify(b => b.UpdateAsync(It.Is<Batch>(x => x.Status == PurchaseOrderReceivingStatus.AwaitingReceiving)), Times.Once);
    }

    [Fact]
    public async Task Handle_UsesReceivedDate_ForCodeDateAndSequence()
    {
        Authenticate();
        _receivingRecords
            .Setup(r => r.WarehouseExistsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.SupplierExistsAsync(3, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _receivingRecords
            .Setup(r => r.BatchExistsAsync(4, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var receivedDate = new DateTime(2026, 3, 7, 8, 30, 0, DateTimeKind.Utc);
        var capturedDate = (DateOnly?)null;
        _receivingRecords
            .Setup(r => r.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .Callback<DateOnly, CancellationToken>((d, _) => capturedDate = d)
            .ReturnsAsync(0);
        _receivingRecords
            .Setup(r => r.AddAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ReceivingRecord rec, CancellationToken _) =>
            {
                rec.ReceivingRecordId = 1;
                rec.CreatedAt = rec.UpdatedAt = DateTime.UtcNow;
                Persisted = rec;
                return rec;
            });

        SetupHydratedRead(1);

        var result = await _sut.Handle(
            new CreateReceivingRecordCommand(new CreateReceivingRecordDto
            {
                SupplierId = 3,
                BatchId = 4,
                WarehouseId = 1,
                ReceivedDate = receivedDate
            }),
            CancellationToken.None);

        result.StatusCode.Should().Be(201);
        capturedDate.Should().Be(DateOnly.FromDateTime(receivedDate));
        result.Data!.ReceivingCode.Should().Be("RCV-20260307-0001");
        result.Data.ReceivedDate.Should().Be(receivedDate);
    }
}
