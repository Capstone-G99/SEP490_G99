using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class SaveCommercialInvoiceTests
{
    [Theory]
    [InlineData(null, "PendingConfirmation")]
    [InlineData(" ", "PendingConfirmation")]
    [InlineData("Draft", "Draft")]
    public async Task NewInvoice_TrimsIdentityAndPersistsLifecycle(string? status, string expected)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var store = new Mock<IInboundDocumentRepository>();
        var start = DateTime.UtcNow;
        var result = await new SaveCommercialInvoiceCommandHandler(store.Object).Handle(new(new CommercialInvoiceDto
        {
            InvoiceNo = " INV-1 ",
            ContractNo = " SC-1 ",
            Status = status!
        }), ct);
        result.StatusCode.Should().Be(201);
        result.Data!.InvoiceNo.Should().Be("INV-1");
        result.Data.Status.Should().Be(expected);
        store.Verify(s => s.AddInvoice(It.Is<CommercialInvoice>(i => i.InvoiceNo == "INV-1"
            && i.ContractNo == "SC-1" && i.CreatedAt >= start && i.UpdatedAt >= start)), Times.Once());
        store.Verify(s => s.SaveAsync(ct), Times.Once());
    }

    [Theory]
    [InlineData("Cancelled", "PendingConfirmation", true)]
    [InlineData("cAnCeLlEd", "pendingconfirmation", true)]
    [InlineData("Cancelled", "Draft", false)]
    [InlineData("Draft", "PendingConfirmation", false)]
    public async Task Reimport_ClearsCancelledReceiptAndPaymentStateOnlyWhenConfirmationRestarts(string original, string next, bool reset)
    {
        var created = DateTime.UtcNow.AddDays(-4);
        var existing = new CommercialInvoice
        {
            InvoiceId = 7,
            InvoiceNo = "INV",
            Status = original,
            CreatedAt = created,
            PaymentNoteJson = "payment",
            FinalTotalAmount = 100,
            ShortageResolution = "deduct",
            ShortageDeductedAmount = 10,
            ExchangeRate = 2,
            ReceivingRecordId = 5,
            ReceivingCode = "RCV-5",
            ReceivingRecordJson = "receipt",
            CompensationStatus = "Pending",
            CompensationNote = "note"
        };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceForImportAsync(It.IsAny<CommercialInvoice>(), default)).ReturnsAsync(existing);
        var result = await new SaveCommercialInvoiceCommandHandler(store.Object).Handle(new(new()
        {
            InvoiceNo = "INV",
            Status = next
        }), default);
        result.StatusCode.Should().Be(200);
        existing.InvoiceId.Should().Be(7);
        existing.CreatedAt.Should().Be(created);
        existing.Status.Should().Be(next);
        existing.PaymentNoteJson.Should().Be(reset ? null : "payment");
        existing.FinalTotalAmount.Should().Be(reset ? null : 100);
        existing.ShortageResolution.Should().Be(reset ? null : "deduct");
        existing.ShortageDeductedAmount.Should().Be(reset ? null : 10);
        existing.ExchangeRate.Should().Be(reset ? null : 2);
        existing.ReceivingRecordId.Should().Be(reset ? null : 5);
        existing.ReceivingCode.Should().Be(reset ? null : "RCV-5");
        existing.ReceivingRecordJson.Should().Be(reset ? null : "receipt");
        existing.CompensationStatus.Should().Be(reset ? null : "Pending");
        existing.CompensationNote.Should().Be(reset ? null : "note");
        store.Verify(s => s.AddInvoice(It.IsAny<CommercialInvoice>()), Times.Never());
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Fact]
    public async Task Reimport_ExplicitValuesReplacePersistedReceiptData()
    {
        var existing = new CommercialInvoice { Status = "Draft", InvoiceNo = "INV" };
        var dto = new CommercialInvoiceDto
        {
            InvoiceNo = "INV",
            Status = "WaitingDelivery",
            PaymentNoteJson = "paid",
            FinalTotalAmount = 200,
            ShortageResolution = "compensation",
            ShortageDeductedAmount = 0,
            ExchangeRate = 3,
            ReceivingRecordId = 9,
            ReceivingCode = "RCV-9",
            ReceivingRecordJson = "json",
            CompensationStatus = "Pending",
            CompensationNote = "replacement",
            Currency = "USD",
            ReconciliationStatus = "MATCHED"
        };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceForImportAsync(It.IsAny<CommercialInvoice>(), default)).ReturnsAsync(existing);
        var result = await new SaveCommercialInvoiceCommandHandler(store.Object).Handle(new(dto), default);
        result.Data.Should().BeEquivalentTo(dto, options => options.Excluding(d => d.CreatedAt).Excluding(d => d.UpdatedAt));
        existing.ReceivingRecordId.Should().Be(9);
        existing.PaymentNoteJson.Should().Be("paid");
        existing.ShortageDeductedAmount.Should().Be(0);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public void BlankInvoiceNumber_FailsBeforeHandler(string? number)
    {
        new SaveCommercialInvoiceCommandValidator().Validate(new SaveCommercialInvoiceCommand(new()
        {
            InvoiceNo = number!
        }))
            .Errors.Should().ContainSingle().Which.PropertyName.Should().Be("Document.InvoiceNo");
    }
}
