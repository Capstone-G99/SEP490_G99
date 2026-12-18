using MediatR;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public sealed class InvoiceReceiptHandlerTests
{
    private static FinalizeInvoiceDto Input => new(
        "INV-1",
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
            [new CreateAccessoryDto { AccessoryName = "Bench", StockQuantity = 2 }],
            []);

    [Theory]
    [InlineData("Completed", 200)]
    [InlineData("Draft", 409)]
    public async Task ExistingReceipt_DoesNotPostStockAgain(string status, int expectedStatus)
    {
        var store = new Mock<IInvoiceReceiptRepository>(MockBehavior.Strict);
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var invoice = new CommercialInvoice { InvoiceNo = "INV-1", ReceivingRecordId = 5 };
        var receipt = new ReceivingRecord { ReceivingRecordId = 5, ReceivingCode = "RCV-5", Status = status };
        var ct = CancellationToken.None;
        store.Setup(s => s.ExecuteAsync(It.IsAny<Func<Task<Result<CompletedReceiptDto>>>>(), ct))
            .Returns((Func<Task<Result<CompletedReceiptDto>>> action, CancellationToken _) => action());
        store.Setup(s => s.GetInvoiceAsync(invoice.InvoiceNo, ct)).ReturnsAsync(invoice);
        store.Setup(s => s.FindExistingReceiptAsync(invoice, ct)).ReturnsAsync(receipt);

        var handler = new InvoiceReceiptHandler(store.Object, sender.Object);
        var result = await handler.Handle(new FinalizeInvoiceCommand(Input, false), ct);

        Assert.Equal(expectedStatus, result.StatusCode);
        if (result.IsSuccess)
            Assert.Equal(receipt.ReceivingRecordId, result.Data!.ReceivingRecordId);
        sender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task SpareParts_RequireMasterDataPermissionBeforePosting()
    {
        var input = Input;
        input.SpareParts.Add(new());
        var handler = new InvoiceReceiptHandler(new Mock<IInvoiceReceiptRepository>(MockBehavior.Strict).Object,
            new Mock<ISender>(MockBehavior.Strict).Object);
        var result = await handler.Handle(new FinalizeInvoiceCommand(input, false), CancellationToken.None);
        Assert.Equal(403, result.StatusCode);
    }

    [Fact]
    public void InvalidTotals_KeepTheOriginalValidationMessage()
    {
        var invalid = Input with
        {
            ExchangeRate = 0
        };
        var errors = new FinalizeInvoiceCommandValidator().Validate(new FinalizeInvoiceCommand(invalid, false)).Errors;
        Assert.Equal("Thông tin chốt phiếu nhập không hợp lệ.", Assert.Single(errors).ErrorMessage);
    }
}
