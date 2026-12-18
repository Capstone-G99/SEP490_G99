using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class AddReceivingInstrumentTests
{
    private readonly Mock<IReceivingRecordRepository> _records = new();
    private readonly Mock<IReceivingInstrumentRepository> _lines = new();
    private readonly ReceivingRecord _record = new() { Status = "Draft" };
    private readonly AddReceivingInstrumentDto _dto = new() { InstrumentTypeId = 1, ModelId = 1, Condition = "New" };
    private readonly AddReceivingInstrumentCommandHandler _handler;

    public AddReceivingInstrumentTests()
    {
        _records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(_record);
        _lines.Setup(r => r.InstrumentTypeExistsAsync(1, default)).ReturnsAsync(true);
        _lines.Setup(r => r.ModelExistsAsync(1, default)).ReturnsAsync(true);
        _lines.Setup(r => r.AddAsync(It.IsAny<ReceivingInstrument>(), default))
            .ReturnsAsync((ReceivingInstrument line, CancellationToken _) => line);
        _handler = new(_records.Object, _lines.Object, Mock.Of<IWarehouseLocationRepository>());
    }

    [Theory]
    [InlineData("SN-001")] // UT-REC-038
    [InlineData(null)] // UT-REC-039
    public async Task ValidLine_StartsPending(string? serial)
    {
        _dto.SerialNumber = serial;
        var result = await _handler.Handle(new(1, _dto));
        result.StatusCode.Should().Be(201);
        result.Data!.InspectionResult.Should().Be("Pending");
        result.Data.SerialNumber.Should().Be(serial);
        _lines.Verify(r => r.AddAsync(It.Is<ReceivingInstrument>(i => i.ReceivingRecordId == 1 && i.InspectionResult == "Pending"), default), Times.Once);
    }

    [Theory]
    [InlineData(9999, "Draft", 1, 1, null, 404, "phiếu nhập")] // UT-REC-040
    [InlineData(1, "Completed", 1, 1, null, 409, "đã được kiểm tra")] // UT-REC-041
    [InlineData(1, "Inspected", 1, 1, null, 409, "đã được kiểm tra")]
    [InlineData(1, "Draft", 9999, 1, null, 404, "loại nhạc cụ")] // UT-REC-042
    [InlineData(1, "Draft", 1, 9999, null, 404, "model")] // UT-REC-043
    [InlineData(1, "Draft", 1, 1, "SN-001", 409, "serial")] // UT-REC-044
    public async Task InvalidLine_IsNotInserted(
        long recordId,
        string status,
        long type,
        long model,
        string? serial,
        int code,
        string error)
    {
        _record.Status = status;
        _dto.InstrumentTypeId = type;
        _dto.ModelId = model;
        _dto.SerialNumber = serial;
        _lines.Setup(r => r.ExistsSerialInRecordAsync(1, "SN-001", default)).ReturnsAsync(true);
        var result = await _handler.Handle(new(recordId, _dto));
        result.StatusCode.Should().Be(code);
        result.Error.Should().Contain(error);
        _lines.Verify(r => r.AddAsync(It.IsAny<ReceivingInstrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData("", 0, 5, "Dto.Condition")] // UT-REC-045
    [InlineData("New", -1, 5, "Dto.PurchasePrice")] // UT-REC-046
    [InlineData("New", 0, 100, null)] // UT-REC-047
    [InlineData("New", 0, 101, "Dto.SerialNumber")] // UT-REC-048
    public async Task ValidateFieldsBeforeAddingLine(
        string condition,
        int price,
        int length,
        string? error)
    {
        _dto.Condition = condition;
        _dto.PurchasePrice = price;
        _dto.SerialNumber = new string('S', length);
        var command = new AddReceivingInstrumentCommand(1, _dto);
        var validation = new AddReceivingInstrumentCommandValidator().Validate(command);
        if (error != null)
        {
            validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(error);
            return;
        }
        validation.IsValid.Should().BeTrue();
        var result = await _handler.Handle(command);
        result.StatusCode.Should().Be(201);
        result.Data!.SerialNumber.Should().Be(_dto.SerialNumber);
    }
}
