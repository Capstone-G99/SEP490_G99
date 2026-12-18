using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class ConfirmReceivingQuantityTests
{
    [Theory]
    [InlineData(true)] // UT-REC-056, UT-INSP-051
    [InlineData(false)] // Standalone receipt without a PO.
    public async Task ReceivedLines_AreSentForInspectionAndStockPosting(bool linkedPo)
    {
        var record = new ReceivingRecord
        {
            ReceivingRecordId = 1,
            Instruments = [new() { ReceivingInstrumentId = 7, InstrumentTypeId = 2, ModelId = 3, LocationId = 1 }]
        };
        if (linkedPo)
            record.Batch = new Batch { BatchItems = [new() { BatchItemId = 1, InstrumentTypeId = 2, ModelId = 3, Quantity = 1 }] };
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var inspected = Result<ReceivingRecordDto>.Success(new()
        {
            Status = "Completed"
        });
        sender.Setup(s => s.Send(It.Is<InspectReceivingRecordCommand>(c =>
                c.ReceivingRecordId == 1 && !c.Dto.SkipMaterialisation && c.Dto.Result == "Passed"
                && c.Dto.LineResults!.Count == 1 && c.Dto.LineResults[0].ReceivingInstrumentId == 7
                && c.Dto.LineResults[0].Result == "Passed"), default)).ReturnsAsync(inspected);
        var result = await new ConfirmReceivingQuantityCommandHandler(records.Object, sender.Object).Handle(new(1), default);
        result.Should().BeSameAs(inspected);
        sender.VerifyAll();
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("INV-1", 1L)]
    public async Task MissingLocationOrLinkedInvoice_CannotUseStandaloneCompletion(string? invoiceNo, long? locationId)
    {
        var record = new ReceivingRecord
        {
            InvoiceNo = invoiceNo,
            Instruments = [new() { LocationId = locationId }]
        };
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        var sender = new Mock<ISender>(MockBehavior.Strict);

        var result = await new ConfirmReceivingQuantityCommandHandler(records.Object, sender.Object).Handle(new(1), default);

        result.StatusCode.Should().Be(409);
        sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(9999, false, 404)] // UT-REC-057, UT-INSP-055
    [InlineData(1, true, 409)] // UT-REC-058, UT-INSP-052
    [InlineData(1, false, 400)] // UT-REC-059, UT-INSP-054
    public async Task InvalidReceipt_DoesNotStartInspection(long id, bool shortReceived, int statusCode)
    {
        var record = new ReceivingRecord();
        if (shortReceived)
            record.Batch = new Batch { BatchItems = [new() { BatchItemId = 1, Quantity = 3 }] };
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var result = await new ConfirmReceivingQuantityCommandHandler(records.Object, sender.Object).Handle(new(id), default);
        result.StatusCode.Should().Be(statusCode);
        sender.VerifyNoOtherCalls();
    }
}
