using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class UpdateCommercialInvoiceTests
{
    [Theory]
    [InlineData("Draft", null, 409)]
    [InlineData(null, "Confirmed", 409)]
    [InlineData("Cancelled", "Cancelled", 200)]
    [InlineData(null, null, 200)]
    public async Task CancelledInvoice_CannotBeReopenedThroughInvoiceOrContractStatus(string? status, string? contractStatus, int expected)
    {
        var invoice = new CommercialInvoice { Status = "Cancelled", FinalTotalAmount = 50 };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        var result = await new UpdateCommercialInvoiceCommandHandler(store.Object).Handle(new("INV", new()
        {
            Status = status,
            ContractStatus = contractStatus,
            FinalTotalAmount = 100
        }), default);
        result.StatusCode.Should().Be(expected);
        invoice.Status.Should().Be("Cancelled");
        invoice.FinalTotalAmount.Should().Be(expected == 409 ? 50 : 100);
        store.Verify(s => s.SaveAsync(default), expected == 200 ? Times.Once() : Times.Never());
    }

    [Theory]
    [InlineData("Draft")]
    [InlineData("PendingPlacement")]
    [InlineData("InTransitToWarehouse")]
    [InlineData("AwaitingWarehouseConfirmation")]
    [InlineData("Completed")]
    public async Task ReceiptSync_PreservesWarehouseLifecycleAndExistingSupplierWhenLookupMisses(string receiptStatus)
    {
        var invoice = new CommercialInvoice { InvoiceNo = "INV", Status = "Draft", ReceivingCode = "RCV", FinalTotalAmount = 200 };
        var receipt = new ReceivingRecord { Status = receiptStatus, SupplierId = 8, PortOfLoading = "Old port", ContainerName = "Old container" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        store.Setup(s => s.FindReceiptByCodeAsync("RCV", default)).ReturnsAsync(receipt);
        var result = await new UpdateCommercialInvoiceCommandHandler(store.Object).Handle(new("INV", new()
        {
            FinalTotalAmount = 300
        }), default);
        result.IsSuccess.Should().BeTrue();
        receipt.Status.Should().Be(receiptStatus);
        receipt.CifTotal.Should().Be(300);
        receipt.SupplierId.Should().Be(8);
        receipt.PortOfLoading.Should().Be("Old port");
        receipt.ContainerName.Should().Be("Old container");
        store.Verify(s => s.AddReceipt(It.IsAny<ReceivingRecord>()), Times.Never());
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Fact]
    public async Task MissingReceipt_CreatesDraftWithContractShippingDetails()
    {
        var invoice = new CommercialInvoice { InvoiceNo = "INV", ContractId = 8, ContractNo = "SC", ReceivingCode = "RCV", TotalAmount = 250 };
        var contract = new SalesContract { PortOfLoading = "Japan", PortOfDischarge = "Vietnam", ContainerInfo = "BOX" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        store.Setup(s => s.GetContractByIdAsync(8, default)).ReturnsAsync(contract);
        store.Setup(s => s.FindSupplierIdAsync(It.IsAny<string?>(), default)).ReturnsAsync(9);
        var result = await new UpdateCommercialInvoiceCommandHandler(store.Object).Handle(new("INV", new()), default);
        result.IsSuccess.Should().BeTrue();
        store.Verify(s => s.AddReceipt(It.Is<ReceivingRecord>(r => r.Status == "Draft" && r.ReceivingCode == "RCV"
            && r.InvoiceNo == "INV" && r.CifTotal == 250 && r.SupplierId == 9 && r.PortOfLoading == "Japan"
            && r.PortOfDischarge == "Vietnam" && r.ContainerName == "BOX")), Times.Once());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ReceiptSyncFailure_PropagatesCancellationAndToleratesOtherLookupFailure(bool cancelled)
    {
        var invoice = new CommercialInvoice { InvoiceNo = "INV", ReceivingCode = "RCV" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        store.Setup(s => s.FindReceiptByCodeAsync("RCV", default))
            .ThrowsAsync(cancelled ? new OperationCanceledException() : new InvalidOperationException("lookup failure"));
        var handler = new UpdateCommercialInvoiceCommandHandler(store.Object);
        if (cancelled)
        {
            Func<Task> action = () => handler.Handle(new("INV", new()), default);
            await action.Should().ThrowAsync<OperationCanceledException>();
            store.Verify(s => s.SaveAsync(default), Times.Never());
        }
        else
        {
            (await handler.Handle(new("INV", new()), default)).IsSuccess.Should().BeTrue();
            store.Verify(s => s.SaveAsync(default), Times.Once());
        }
    }

    [Fact]
    public async Task MissingInvoice_DoesNotWrite()
    {
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindInvoiceAsync("missing", default)).ReturnsAsync((CommercialInvoice?)null);
        (await new UpdateCommercialInvoiceCommandHandler(store.Object).Handle(new("missing", new()), default)).StatusCode.Should().Be(404);
    }
}
