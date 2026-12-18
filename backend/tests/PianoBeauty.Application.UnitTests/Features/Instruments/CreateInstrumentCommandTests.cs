using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Instruments.Commands;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Instruments;

public class CreateInstrumentCommandTests
{
    private readonly Mock<IInstrumentRepository> _instruments = new();
    private readonly Mock<IInstrumentModelRepository> _models = new();
    private readonly Mock<IWarehouseLocationRepository> _locations = new();
    private readonly CreateInstrumentDto _dto = new()
    {
        InventoryNumber = "INS-20261106-0001",
        InstrumentTypeId = 1,
        ModelId = 10,
        Condition = "New"
    };
    private readonly CreateInstrumentCommandHandler _handler;

    public CreateInstrumentCommandTests()
    {
        _models.Setup(r => r.ExistsAsync(10)).ReturnsAsync(true);
        _instruments.Setup(r => r.AddAsync(It.IsAny<Instrument>(), default))
            .ReturnsAsync((Instrument entity, CancellationToken _) => entity);
        _handler = new(_instruments.Object, _models.Object, _locations.Object);
    }

    [Theory]
    [InlineData("New", "Available", 5)] // UT-INS-001
    [InlineData("Used", "Out-for-repair", null)] // UT-INS-002
    [InlineData("Unrepairable", "PendingDisposal", null)] // UT-INS-003
    public async Task Create_DerivesStatusAndRecordsReceipt(string condition, string status, int? location)
    {
        _dto.Condition = condition;
        _dto.LocationId = location;
        if (location.HasValue)
        {
            _locations.Setup(r => r.ExistsAsync(5)).ReturnsAsync(true);
            _locations.Setup(r => r.GetByIdAsync(5)).ReturnsAsync(new WarehouseLocation { LocationId = 5, IsActive = true, LocationType = "INSTRUMENT" });
            _instruments.Setup(r => r.GetOccupiedLocationIdsAsync(It.IsAny<IEnumerable<long>>(), null, default))
                .ReturnsAsync(new HashSet<long>());
        }
        var start = DateTime.UtcNow;
        var result = await _handler.Handle(new(_dto));
        result.StatusCode.Should().Be(201);
        result.Data!.Status.Should().Be(status);
        result.Data.Condition.Should().Be(condition);
        result.Data.LocationId.Should().Be(location);
        result.Data.InventoryNumber.Should().Be(_dto.InventoryNumber);
        _instruments.Verify(r => r.AddAsync(It.Is<Instrument>(i => i.ReceivedAt >= start && i.ReceivedAt <= DateTime.UtcNow), default), Times.Once);
    }

    [Theory]
    [InlineData(true, "Số kiểm kê đã tồn tại")] // UT-INS-004
    [InlineData(false, "Số serial đã tồn tại")] // UT-INS-005
    public async Task DuplicateIdentifier_RejectsWithoutInsert(bool duplicateInventoryNumber, string error)
    {
        _dto.SerialNumber = "SN-001";
        _instruments.Setup(r => r.ExistsByInventoryNumberAsync(_dto.InventoryNumber, null, default)).ReturnsAsync(duplicateInventoryNumber);
        _instruments.Setup(r => r.ExistsBySerialNumberAsync("SN-001", null, default)).ReturnsAsync(!duplicateInventoryNumber);
        var result = await _handler.Handle(new(_dto));
        result.StatusCode.Should().Be(409);
        result.Error.Should().Be(error);
        _instruments.Verify(r => r.AddAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Fact] // UT-INS-006
    public async Task MissingSerial_SkipsSerialLookup()
    {
        var result = await _handler.Handle(new(_dto));
        result.StatusCode.Should().Be(201);
        result.Data!.SerialNumber.Should().BeNull();
        _instruments.Verify(r => r.ExistsBySerialNumberAsync(It.IsAny<string>(), null, default), Times.Never);
    }

    [Theory]
    [InlineData(9999, null, false, null, "New", 404, "Không tìm thấy model")] // UT-INS-007
    [InlineData(10, 9999, false, null, "New", 404, "Không tìm thấy vị trí")] // UT-INS-008
    [InlineData(10, 77, false, "INSTRUMENT", "Used", 409, "Ô lưu kho nhạc cụ không hợp lệ hoặc đã bị xóa")] // UT-INS-009
    [InlineData(10, 88, true, "SPARE_PART", "New", 409, "Ô lưu kho nhạc cụ không hợp lệ hoặc đã bị xóa")] // UT-INS-010
    [InlineData(10, 9, true, "INSTRUMENT", "Used", 409, "Mỗi ô chỉ được chứa một cây đàn")] // UT-INS-011
    [InlineData(10, 9, true, "INSTRUMENT", "Unrepairable", 409, "Mỗi ô chỉ được chứa một cây đàn")] // UT-INS-012
    public async Task InvalidModelOrLocation_RejectsWithoutInsert(
        int model,
        int? location,
        bool active,
        string? type,
        string condition,
        int code,
        string error)
    {
        _dto.Condition = condition;
        _dto.ModelId = model;
        _dto.LocationId = location;
        if (location is int id && type != null)
        {
            _locations.Setup(r => r.ExistsAsync(id)).ReturnsAsync(true);
            _locations.Setup(r => r.GetByIdAsync(id)).ReturnsAsync(new WarehouseLocation { LocationId = id, IsActive = active, LocationType = type });
            _instruments.Setup(r => r.GetOccupiedLocationIdsAsync(It.IsAny<IEnumerable<long>>(), null, default)).ReturnsAsync(new HashSet<long> { id });
        }
        var result = await _handler.Handle(new(_dto));
        result.StatusCode.Should().Be(code);
        result.Error.Should().Be(error);
        _instruments.Verify(r => r.AddAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData(100, 100, 1000, null)] // UT-INS-013, 015, 021
    [InlineData(101, 100, 1000, "Dto.InventoryNumber")] // UT-INS-014
    [InlineData(100, 101, 1000, "Dto.SerialNumber")] // UT-INS-016
    [InlineData(100, 100, 1001, "Dto.Notes")] // UT-INS-022
    public async Task TextLimits_ValidateFieldsAndPreserveAcceptedValues(
        int inventoryLength,
        int serialLength,
        int notesLength,
        string? invalidField)
    {
        _dto.InventoryNumber = new string('I', inventoryLength);
        _dto.SerialNumber = new string('S', serialLength);
        _dto.Notes = new string('N', notesLength);
        var command = new CreateInstrumentCommand(_dto);
        var validation = new CreateInstrumentCommandValidator().Validate(command);
        if (invalidField != null)
        {
            validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(invalidField);
            return;
        }
        validation.IsValid.Should().BeTrue();
        var result = await _handler.Handle(command);
        result.StatusCode.Should().Be(201);
        result.Data!.InventoryNumber.Should().Be(_dto.InventoryNumber);
        result.Data.SerialNumber.Should().Be(_dto.SerialNumber);
        result.Data.Notes.Should().Be(_dto.Notes);
    }

    [Theory]
    [InlineData("", 0, "Dto.Condition")] // UT-INS-023
    [InlineData("New", -1, "Dto.PurchasePrice")] // UT-INS-024
    public void InvalidConditionOrPurchasePrice_IdentifiesField(string condition, int price, string field)
    {
        _dto.Condition = condition;
        _dto.PurchasePrice = price;
        new CreateInstrumentCommandValidator().Validate(new CreateInstrumentCommand(_dto))
            .Errors.Should().ContainSingle().Which.PropertyName.Should().Be(field);
    }
}
