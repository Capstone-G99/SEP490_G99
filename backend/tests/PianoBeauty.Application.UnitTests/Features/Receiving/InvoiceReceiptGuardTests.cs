using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class InvoiceReceiptGuardTests
{
    private readonly Mock<IInvoiceReceiptRepository> _store = new();
    private readonly Mock<ISender> _sender = new(MockBehavior.Strict);
    private readonly CommercialInvoice _invoice = new() { InvoiceNo = "INV", Status = "Draft" };
    private static FinalizeInvoiceDto Input => new(
        " INV ",
        null,
        null,
        "full",
        100,
        1,
        0,
        null,
        0,
        [],
            [],
            [new() { AccessoryName = "Bench", StockQuantity = 1, LocationId = 5 }],
            []);

    public InvoiceReceiptGuardTests()
    {
        _store.Setup(s => s.ExecuteAsync(It.IsAny<Func<Task<Result<CompletedReceiptDto>>>>(), default))
            .Returns((Func<Task<Result<CompletedReceiptDto>>> action, CancellationToken _) => action());
        _store.Setup(s => s.GetInvoiceAsync("INV", default)).ReturnsAsync(_invoice);
    }

    [Theory]
    [InlineData("Cancelled")]
    [InlineData("Canceled")]
    [InlineData("Completed")]
    public async Task TerminalInvoice_DoesNotSendStockCommands(string status)
    {
        _invoice.Status = status;
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new FinalizeInvoiceCommand(Input, false), default);
        result.StatusCode.Should().Be(409);
        _sender.VerifyNoOtherCalls();
        _store.Verify(s => s.SaveAsync(default), Times.Never());
    }

    [Fact]
    public async Task MissingInvoice_Returns404WithoutPosting()
    {
        _store.Setup(s => s.GetInvoiceAsync("INV", default)).ReturnsAsync((CommercialInvoice?)null);
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new FinalizeInvoiceCommand(Input, false), default);
        result.StatusCode.Should().Be(404);
        _sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("Cancelled")]
    [InlineData("Canceled")]
    public async Task CancelledContract_DoesNotPostReceipt(string status)
    {
        _store.Setup(s => s.FindContractAsync(_invoice, default)).ReturnsAsync(new SalesContract { Status = status });
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new FinalizeInvoiceCommand(Input, false), default);
        result.StatusCode.Should().Be(409);
        _sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(null, "Bench", 1)]
    [InlineData(999, "Bench", 1)]
    [InlineData(5, " ", 1)]
    [InlineData(5, "Bench", 0)]
    public async Task InvalidReceivedAccessory_BlocksReceiptCreation(int? location, string name, int quantity)
    {
        _store.Setup(s => s.GetLocationsAsync(It.IsAny<long?[]>(), true, default))
            .ReturnsAsync(new Dictionary<long, WarehouseLocation> { [5] = new() { LocationId = 5 } });
        var input = Input;
        input.Accessories[0].LocationId = location;
        input.Accessories[0].AccessoryName = name;
        input.Accessories[0].StockQuantity = quantity;
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new FinalizeInvoiceCommand(input, false), default);
        result.StatusCode.Should().Be(400);
        _sender.VerifyNoOtherCalls();
        _store.Verify(s => s.SaveAsync(default), Times.Never());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Recovery_MissingReceiptOrInvoiceStopsBeforeMaterialisation(bool receiptExists)
    {
        _store.Setup(s => s.GetReceiptAsync(5, default)).ReturnsAsync(receiptExists ? new ReceivingRecord() : null);
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new RecoverInvoiceDeductionCommand(5), default);
        result.StatusCode.Should().Be(receiptExists ? 409 : 404);
        _sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task ReceiptCreationFailure_ReturnsNestedStatusAndDoesNotCompleteInvoice()
    {
        _store.Setup(s => s.GetLocationsAsync(It.IsAny<long?[]>(), true, default))
            .ReturnsAsync(new Dictionary<long, WarehouseLocation> { [5] = new() { LocationId = 5 } });
        _sender.Setup(s => s.Send(It.IsAny<CreateReceivingRecordCommand>(), default))
            .ReturnsAsync(Result<ReceivingRecordDto>.Failure("invalid supplier", 400));
        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object).Handle(new FinalizeInvoiceCommand(Input, false), default);
        result.StatusCode.Should().Be(400);
        result.Error.Should().Be("invalid supplier");
        _invoice.Status.Should().Be("Draft");
        _store.Verify(s => s.SaveAsync(default), Times.Never());
    }

    [Fact]
    public async Task CompletedReceiptWithDifferentInvoiceLink_ReturnsConflictWithoutWriting()
    {
        _invoice.ReceivingRecordId = 8;
        var existing = new ReceivingRecord
        {
            ReceivingRecordId = 9,
            ReceivingCode = "RCV-9",
            Status = "Completed"
        };
        _store.Setup(s => s.FindExistingReceiptAsync(_invoice, default)).ReturnsAsync(existing);

        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object)
            .Handle(new FinalizeInvoiceCommand(Input, false), default);

        result.StatusCode.Should().Be(409);
        _store.Verify(s => s.SaveAsync(default), Times.Never());
        _sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task RecoverAlreadyCompletedReceipt_ReturnsSameReceiptWithoutWriting()
    {
        var receipt = new ReceivingRecord
        {
            ReceivingRecordId = 5,
            ReceivingCode = "RCV-5",
            Status = "Completed"
        };
        _invoice.Status = "Completed";
        _store.Setup(s => s.GetReceiptAsync(5, default)).ReturnsAsync(receipt);
        _store.Setup(s => s.GetLinkedInvoiceAsync(5, receipt, default)).ReturnsAsync(_invoice);
        var handler = new InvoiceReceiptHandler(_store.Object, _sender.Object);

        var first = await handler.Handle(new RecoverInvoiceDeductionCommand(5), default);
        var second = await handler.Handle(new RecoverInvoiceDeductionCommand(5), default);

        first.Data!.ReceivingRecordId.Should().Be(5);
        second.Data!.ReceivingRecordId.Should().Be(5);
        _store.Verify(s => s.SaveAsync(default), Times.Never());
        _sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("posted receipt")]
    [InlineData("PendingPlacement")]
    [InlineData("InTransitToWarehouse")]
    [InlineData("AwaitingWarehouseConfirmation")]
    [InlineData("entered count")]
    [InlineData("missing location")]
    [InlineData("already materialised")]
    [InlineData("inspection changed")]
    [InlineData("referenced part")]
    [InlineData("no received stock")]
    public async Task RecoverChangedStock_ReturnsConflictBeforePosting(string change)
    {
        var receipt = new ReceivingRecord
        {
            ReceivingRecordId = 5,
            ReceivingCode = "RCV-5",
            Status = change is "PendingPlacement" or "InTransitToWarehouse" or "AwaitingWarehouseConfirmation"
                ? change
                : "Draft"
        };
        _invoice.Status = "AwaitingReceiving";
        _invoice.ShortageResolution = "deduct";
        _invoice.ShortageDeductedAmount = 10;
        _invoice.FinalTotalAmount = 90;
        _invoice.ExchangeRate = 1;
        _store.Setup(s => s.GetReceiptAsync(5, default)).ReturnsAsync(receipt);
        _store.Setup(s => s.GetLinkedInvoiceAsync(5, receipt, default)).ReturnsAsync(_invoice);
        _store.Setup(s => s.HasPostedReceiptAsync(5, default)).ReturnsAsync(change == "posted receipt");
        _store.Setup(s => s.GetLinesAsync(5, default)).ReturnsAsync(change == "no received stock"
            ? [] : [new ReceivingInstrument
            {
                LocationId = change == "missing location" ? null : 5,
                MaterialisedInstrumentId = change == "already materialised" ? 7 : null,
                InspectionResult = change == "inspection changed" ? "Passed" : "Pending"
            }]);
        _store.Setup(s => s.CountEnteredAsync(5, default))
            .ReturnsAsync(change == "entered count" ? 2 : change == "no received stock" ? 0 : 1);
        _store.Setup(s => s.GetReferencedAccessoriesAsync(It.IsAny<string>(), default))
            .ReturnsAsync([]);
        _store.Setup(s => s.GetReferencedPartsAsync(It.IsAny<string>(), default))
            .ReturnsAsync(change == "referenced part" ? [new SparePart()] : []);

        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object)
            .Handle(new RecoverInvoiceDeductionCommand(5), default);

        result.StatusCode.Should().Be(409);
        _store.Verify(s => s.SaveAsync(default), Times.Never());
        _sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(0, false, false)]
    [InlineData(1, true, false)]
    [InlineData(1, false, true)]
    public async Task RecoverChangedAccessory_ReturnsConflictWithoutWriting(
        int quantity,
            bool createdBeforeReceipt,
            bool updatedAfterReceipt)
    {
        var createdAt = new DateTime(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc);
        var receipt = new ReceivingRecord
        {
            ReceivingRecordId = 5,
            ReceivingCode = "RCV-5",
            Status = "Draft",
            CreatedAt = createdAt,
            UpdatedAt = createdAt.AddMinutes(10)
        };
        _invoice.Status = "AwaitingReceiving";
        _invoice.ShortageResolution = "deduct";
        _invoice.ShortageDeductedAmount = 10;
        _invoice.FinalTotalAmount = 90;
        _invoice.ExchangeRate = 2;
        _store.Setup(s => s.GetReceiptAsync(5, default)).ReturnsAsync(receipt);
        _store.Setup(s => s.GetLinkedInvoiceAsync(5, receipt, default)).ReturnsAsync(_invoice);
        _store.Setup(s => s.GetLinesAsync(5, default)).ReturnsAsync([]);
        _store.Setup(s => s.CountEnteredAsync(5, default)).ReturnsAsync(0);
        _store.Setup(s => s.GetReferencedAccessoriesAsync(It.IsAny<string>(), default))
            .ReturnsAsync([new Accessory
            {
                AccessoryName = "Bench", StockQuantity = quantity, LocationId = 5,
                CreatedAt = createdBeforeReceipt ? createdAt.AddSeconds(-1) : createdAt,
                UpdatedAt = updatedAfterReceipt ? receipt.UpdatedAt.AddSeconds(1) : receipt.UpdatedAt
            }]);
        _store.Setup(s => s.GetReferencedPartsAsync(It.IsAny<string>(), default)).ReturnsAsync([]);

        var result = await new InvoiceReceiptHandler(_store.Object, _sender.Object)
            .Handle(new RecoverInvoiceDeductionCommand(5), default);

        result.StatusCode.Should().Be(409);
        _store.Verify(s => s.SaveAsync(default), Times.Never());
        _sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task RecoverValidAccessoryOnly_CompletesDocumentsAndReplayDoesNotPostAgain()
    {
        var createdAt = new DateTime(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc);
        var receipt = new ReceivingRecord
        {
            ReceivingRecordId = 5,
            ReceivingCode = "RCV-5",
            Status = "Draft",
            CreatedAt = createdAt,
            UpdatedAt = createdAt.AddMinutes(10)
        };
        _invoice.Status = "AwaitingReceiving";
        _invoice.ShortageResolution = "deduct";
        _invoice.ShortageDeductedAmount = 10;
        _invoice.FinalTotalAmount = 90;
        _invoice.ExchangeRate = 2;
        var contract = new SalesContract { Status = "AwaitingReceiving" };
        var accessory = new Accessory
        {
            AccessoryName = "Bench",
            StockQuantity = 2,
            PurchasePrice = 20,
            LocationId = 5,
            CreatedAt = createdAt,
            UpdatedAt = receipt.UpdatedAt
        };
        _store.Setup(s => s.GetReceiptAsync(5, default)).ReturnsAsync(receipt);
        _store.Setup(s => s.GetLinkedInvoiceAsync(5, receipt, default)).ReturnsAsync(_invoice);
        _store.Setup(s => s.FindContractAsync(_invoice, default)).ReturnsAsync(contract);
        _store.Setup(s => s.GetLinesAsync(5, default)).ReturnsAsync([]);
        _store.Setup(s => s.CountEnteredAsync(5, default)).ReturnsAsync(0);
        _store.Setup(s => s.GetReferencedAccessoriesAsync(It.IsAny<string>(), default))
            .ReturnsAsync([accessory]);
        _store.Setup(s => s.GetReferencedPartsAsync(It.IsAny<string>(), default)).ReturnsAsync([]);
        _store.Setup(s => s.GetLocationsAsync(It.IsAny<long?[]>(), false, default))
            .ReturnsAsync(new Dictionary<long, WarehouseLocation>
            {
                [5] = new() { LocationId = 5, LocationName = "Shelf A" }
            });
        _store.Setup(s => s.GetReceivedPianosAsync(5, default)).ReturnsAsync([]);
        var handler = new InvoiceReceiptHandler(_store.Object, _sender.Object);

        var first = await handler.Handle(new RecoverInvoiceDeductionCommand(5), default);
        var second = await handler.Handle(new RecoverInvoiceDeductionCommand(5), default);

        first.Data!.ReceivingRecordId.Should().Be(5);
        second.Data!.ReceivingRecordId.Should().Be(5);
        receipt.Status.Should().Be("Completed");
        receipt.CifTotal.Should().Be(90);
        _invoice.Status.Should().Be("Completed");
        _invoice.ReceivingRecordId.Should().Be(5);
        contract.Status.Should().Be("Completed");
        _invoice.ReceivingRecordJson.Should().Contain("Bench").And.Contain("Shelf A");
        _store.Verify(s => s.SaveAsync(default), Times.Once());
        _sender.VerifyNoOtherCalls();
    }
}
