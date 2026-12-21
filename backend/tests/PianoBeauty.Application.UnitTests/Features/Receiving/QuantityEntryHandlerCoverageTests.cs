using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public sealed class QuantityEntryHandlerCoverageTests
{
    [Theory]
    [InlineData(false, null, "Draft", 401)]
    [InlineData(true, null, "Draft", 401)]
    [InlineData(true, 12L, null, 404)]
    [InlineData(true, 12L, "Completed", 409)]
    [InlineData(true, 12L, "PendingPlacement", 409)]
    [InlineData(true, 12L, "Cancelled", 409)]
    public async Task Add_GuardsRejectBeforeTransaction(bool authenticated, long? userId, string? status, int expected)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var user = User(authenticated, userId);
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default))
            .ReturnsAsync(status == null ? null : new ReceivingRecord { ReceivingRecordId = 1, Status = status });
        var result = await new AddReceivingQuantityEntryCommandHandler(uow.Object, user.Object)
            .Handle(new(1, new() { BatchItemId = 100, ContainerName = "A", Quantity = 1 }), default);
        result.StatusCode.Should().Be(expected);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData(false, null, "Draft", true, 1, 401)]
    [InlineData(true, null, "Draft", true, 1, 401)]
    [InlineData(true, 12L, null, true, 1, 404)]
    [InlineData(true, 12L, "Completed", true, 1, 409)]
    [InlineData(true, 12L, "Cancelled", true, 1, 409)]
    [InlineData(true, 12L, "Draft", false, 1, 404)]
    [InlineData(true, 12L, "Inspecting", false, 1, 404)]
    [InlineData(true, 12L, "PendingPlacement", true, 2, 409)]
    [InlineData(true, 12L, "PendingPlacement", true, 0, 409)]
    public async Task Update_GuardsPreserveOriginalQuantity(bool authenticated, long? userId, string? status,
        bool entryExists, int quantity, int expected)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = status ?? "Draft" };
        var entry = new ReceivingQuantityEntry { ReceivingQuantityEntryId = 2, Quantity = 1 };
        if (entryExists) record.QuantityEntries.Add(entry);
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(status == null ? null : record);
        var result = await new UpdateReceivingQuantityEntryCommandHandler(uow.Object, User(authenticated, userId).Object)
            .Handle(new(1, 2, new() { ContainerName = "B", Quantity = quantity }), default);
        result.StatusCode.Should().Be(expected);
        entry.Quantity.Should().Be(1);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Both_RejectMissingOrArchivedLocation(bool update, bool exists)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = "Draft" };
        record.QuantityEntries.Add(new ReceivingQuantityEntry { ReceivingQuantityEntryId = 2, Quantity = 1 });
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        uow.Setup(x => x.WarehouseLocations.GetByIdAsync(5))
            .ReturnsAsync(exists ? new WarehouseLocation { LocationId = 5, IsActive = false } : null);
        var result = update
            ? await new UpdateReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
                .Handle(new(1, 2, new() { ContainerName = "A", Quantity = 1, LocationId = 5 }), default)
            : await new AddReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
                .Handle(new(1, new() { ContainerName = "A", Quantity = 1, LocationId = 5 }), default);
        result.StatusCode.Should().Be(400);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData("Draft")]
    [InlineData("Inspecting")]
    public async Task Add_RejectsItemOutsideLinkedPurchaseOrder(string status)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default))
            .ReturnsAsync(new ReceivingRecord { ReceivingRecordId = 1, Status = status, Batch = new Batch() });
        var result = await new AddReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
            .Handle(new(1, new() { BatchItemId = 100, ContainerName = "A", Quantity = 1 }), default);
        result.StatusCode.Should().Be(404);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData(false, "")]
    [InlineData(false, "duplicate")]
    [InlineData(true, "")]
    [InlineData(true, "duplicate")]
    public async Task Both_RejectMissingOrCaseInsensitiveDuplicateSerialBeforeWriting(bool update, string serial)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = "Draft", Batch = new Batch() };
        record.Batch.BatchItems.Add(new BatchItem { BatchItemId = 100, InstrumentTypeId = 3, ModelId = 4, Condition = "New" });
        record.QuantityEntries.Add(new ReceivingQuantityEntry { ReceivingQuantityEntryId = 2, BatchItemId = 100, Quantity = 2 });
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        var items = new List<ReceivingItemDetailDto> { new() { SerialNumber = serial }, new() { SerialNumber = serial.ToUpperInvariant() } };
        var result = update
            ? await new UpdateReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
                .Handle(new(1, 2, new() { ContainerName = "A", Quantity = 2, Items = items }), default)
            : await new AddReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
                .Handle(new(1, new() { BatchItemId = 100, ContainerName = "A", Quantity = 2, Items = items }), default);
        result.StatusCode.Should().Be(400);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData(false, 1)]
    [InlineData(false, 3)]
    [InlineData(true, 1)]
    [InlineData(true, 3)]
    public async Task Add_CreatesQuantityAndInstrumentLinesOnlyForInstruments(bool sparePart, int quantity)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = "Inspecting", Batch = new Batch() };
        record.Batch.BatchItems.Add(new BatchItem { BatchItemId = 100, InstrumentTypeId = 3, ModelId = 4,
            InstrumentName = "Piano", Condition = "New", ProposedPurchasePrice = 50, IsSparePart = sparePart });
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        var result = await new AddReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
            .Handle(new(1, new() { BatchItemId = 100, ContainerName = "  Container A  ", Quantity = quantity }), default);
        result.StatusCode.Should().Be(201);
        uow.Verify(x => x.ReceivingQuantityEntries.AddAsync(It.Is<ReceivingQuantityEntry>(e =>
            e.Quantity == quantity && e.ContainerName == "Container A" && e.CreatedBy == 12
            && e.PurchaseUnitPrice == 50 && e.BatchItemId == 100), default), Times.Once);
        uow.Verify(x => x.ReceivingInstruments.AddAsync(It.Is<ReceivingInstrument>(i =>
            i.InstrumentTypeId == 3 && i.ModelId == 4 && i.PurchasePrice == 50
            && i.InspectionResult == "Pending"), default), Times.Exactly(sparePart ? 0 : quantity));
    }

    [Theory]
    [InlineData("Draft", 1)]
    [InlineData("Inspecting", 3)]
    [InlineData("PendingPlacement", 2)]
    public async Task Update_SparePartPersistsQuantityWithoutCreatingPianoLines(string status, int quantity)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = status };
        var entry = new ReceivingQuantityEntry { ReceivingQuantityEntryId = 2, Quantity = 2, ContainerName = "Old", InstrumentName = "Linh kiện" };
        record.QuantityEntries.Add(entry);
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        var result = await new UpdateReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
            .Handle(new(1, 2, new() { ContainerName = " New ", Quantity = quantity, IsSparePart = true }), default);
        result.StatusCode.Should().Be(200);
        entry.Quantity.Should().Be(quantity);
        entry.ContainerName.Should().Be("New");
        entry.Notes.Should().Contain("Linh kiện");
        uow.Verify(x => x.ReceivingQuantityEntries.UpdateAsync(entry, default), Times.Once);
        uow.Verify(x => x.ReceivingInstruments.AddAsync(It.IsAny<ReceivingInstrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData("Draft", 1)]
    [InlineData("Draft", 2)]
    [InlineData("Draft", 3)]
    [InlineData("Inspecting", 1)]
    [InlineData("Inspecting", 3)]
    [InlineData("PendingPlacement", 2)]
    public async Task Update_ResizesOnlyMatchingUnmaterializedInstrumentLines(string status, int quantity)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var record = new ReceivingRecord { ReceivingRecordId = 1, Status = status };
        var entry = new ReceivingQuantityEntry { ReceivingQuantityEntryId = 2, Quantity = 2,
            InstrumentName = "Piano", InstrumentTypeId = 3, ModelId = 4, ContainerName = "Old" };
        record.QuantityEntries.Add(entry);
        var lines = Enumerable.Range(1, 2).Select(i => new ReceivingInstrument {
            ReceivingInstrumentId = i, InstrumentTypeId = 3, ModelId = 4,
            InspectionResult = status == "PendingPlacement" ? "Passed" : "Pending",
            Notes = "Sản phẩm giao ngoài PO; Container: Old" }).ToList();
        foreach (var line in lines) record.Instruments.Add(line);
        var unrelated = new ReceivingInstrument { ReceivingInstrumentId = 9, InstrumentTypeId = 99, Notes = "Unrelated" };
        record.Instruments.Add(unrelated);
        uow.Setup(x => x.ReceivingRecords.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        var result = await new UpdateReceivingQuantityEntryCommandHandler(uow.Object, User(true, 12).Object)
            .Handle(new(1, 2, new() { ContainerName = "New", Quantity = quantity }), default);
        result.StatusCode.Should().Be(200);
        entry.Quantity.Should().Be(quantity);
        unrelated.Notes.Should().Be("Unrelated");
        lines.Take(Math.Min(2, quantity)).Should().OnlyContain(i => i.Notes!.Contains("Container: New"));
        uow.Verify(x => x.ReceivingInstruments.AddAsync(It.Is<ReceivingInstrument>(i =>
            i.InstrumentTypeId == 3 && i.ModelId == 4 && i.InspectionResult == "Pending"), default), Times.Exactly(Math.Max(0, quantity - 2)));
        uow.Verify(x => x.ReceivingInstruments.RemoveRangeAsync(It.Is<IEnumerable<ReceivingInstrument>>(r =>
            r.Count() == 2 - quantity && !r.Contains(unrelated)), default), Times.Exactly(quantity < 2 ? 1 : 0));
    }

    private static Mock<ICurrentUserService> User(bool authenticated, long? id)
    {
        var user = new Mock<ICurrentUserService>();
        user.SetupGet(x => x.IsAuthenticated).Returns(authenticated);
        user.SetupGet(x => x.UserId).Returns(id);
        return user;
    }
}
