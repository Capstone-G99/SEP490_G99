using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class InboundDocumentStatusTests
{
    [Theory]
    [InlineData("Cancelled", "WaitingDelivery", 409)]
    [InlineData("cAnCeLlEd", "Draft", 409)]
    [InlineData("Cancelled", "Cancelled", 200)]
    [InlineData("Draft", "WaitingDelivery", 200)]
    public async Task InvoiceStatus_EnforcesCancellationAndCascadesToLinkedContract(string original, string next, int expected)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var invoice = new CommercialInvoice { InvoiceId = 4, ContractId = 8, Status = original };
        var contract = new SalesContract { Status = "Draft" };
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindInvoiceAsync("4", ct)).ReturnsAsync(invoice);
        if (expected == 200)
        {
            store.Setup(s => s.GetContractByIdAsync(8, ct)).ReturnsAsync(contract);
            store.Setup(s => s.SaveAsync(ct)).Returns(Task.CompletedTask);
        }
        var result = await new UpdateInvoiceStatusHandler(store.Object).Handle(new("4", next, null), ct);
        result.StatusCode.Should().Be(expected);
        invoice.Status.Should().Be(expected == 200 ? next : original);
        contract.Status.Should().Be(expected == 200 ? next == "WaitingDelivery" ? "InvoiceConfirmed" : next : "Draft");
        store.Verify(s => s.SaveAsync(ct), expected == 200 ? Times.Once() : Times.Never());
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("OwnerApproved", true)]
    [InlineData(" ", false)]
    public async Task InvoiceWithoutContractId_UsesContractNumberAndOptionalOverride(string? contractStatus, bool contractExists)
    {
        var invoice = new CommercialInvoice { ContractNo = "SC-8", Status = "Draft" };
        var contract = contractExists ? new SalesContract { Status = "Draft" } : null;
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        store.Setup(s => s.GetContractByNumberAsync("SC-8", default)).ReturnsAsync(contract);
        var result = await new UpdateInvoiceStatusHandler(store.Object).Handle(new("INV", "WaitingDelivery", contractStatus), default);
        result.IsSuccess.Should().BeTrue();
        invoice.Status.Should().Be("WaitingDelivery");
        if (contract != null)
            contract.Status.Should().Be(contractStatus ?? "InvoiceConfirmed");
        store.Verify(s => s.GetContractByIdAsync(It.IsAny<long>(), default), Times.Never());
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Fact]
    public async Task MissingInvoice_DoesNotSaveOrReadContract()
    {
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindInvoiceAsync("missing", default)).ReturnsAsync((CommercialInvoice?)null);
        var result = await new UpdateInvoiceStatusHandler(store.Object).Handle(new("missing", "Draft", null), default);
        result.StatusCode.Should().Be(404);
        store.VerifyAll();
        store.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(null, null, null, 100, 10, "old")]
    [InlineData("", 0, 0, 100, 10, "old")]
    [InlineData("short", -1, -1, 100, 10, "short")]
    [InlineData("short", 120, 12, 120, 12, "short")]
    public async Task ContractStatus_PreservesOmittedOrNonpositiveTotals(
        string? notes,
        int? amount,
        int? units,
        int expectedAmount,
        int expectedUnits,
        string expectedNotes)
    {
        var contract = new SalesContract { Status = "Draft", TotalAmount = 100, TotalUnits = 10, ShortageNotes = "old" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindContractAsync("SC", default)).ReturnsAsync(contract);
        var start = DateTime.UtcNow;
        var result = await new UpdateSalesContractStatusHandler(store.Object).Handle(new("SC", "WaitingDelivery", notes, amount, units), default);
        result.IsSuccess.Should().BeTrue();
        contract.Status.Should().Be("WaitingDelivery");
        contract.TotalAmount.Should().Be(expectedAmount);
        contract.TotalUnits.Should().Be(expectedUnits);
        contract.ShortageNotes.Should().Be(expectedNotes);
        contract.UpdatedAt.Should().BeOnOrAfter(start);
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Fact]
    public async Task MissingContract_DoesNotSave()
    {
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindContractAsync("missing", default)).ReturnsAsync((SalesContract?)null);
        var result = await new UpdateSalesContractStatusHandler(store.Object).Handle(new("missing", "Draft", null, null, null), default);
        result.StatusCode.Should().Be(404);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("paid by bank")]
    public async Task PaymentNote_StoresExactValueAndRefreshesTimestamp(string? note)
    {
        var invoice = new CommercialInvoice { PaymentNoteJson = "old" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("INV", default)).ReturnsAsync(invoice);
        var start = DateTime.UtcNow;
        var result = await new UpdateInvoicePaymentNoteCommandHandler(store.Object).Handle(new("INV", note), default);
        result.Should().NotBeNull();
        invoice.PaymentNoteJson.Should().Be(note);
        invoice.UpdatedAt.Should().BeOnOrAfter(start);
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Fact]
    public async Task MissingInvoicePaymentNote_DoesNotSave()
    {
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindInvoiceAsync("missing", default)).ReturnsAsync((CommercialInvoice?)null);
        (await new UpdateInvoicePaymentNoteCommandHandler(store.Object).Handle(new("missing", "note"), default)).Should().BeNull();
    }
}
