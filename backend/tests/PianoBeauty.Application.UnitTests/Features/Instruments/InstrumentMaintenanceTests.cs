using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Instruments.Commands;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Instruments;

public class InstrumentMaintenanceTests
{
    private readonly Instrument _instrument = new()
    {
        InstrumentId = 100,
        Notes = "old note",
        Status = "Available",
        Condition = "Used",
        PurchasePrice = 50000000,
        CurrentCostPrice = 50000000,
        SerialNumber = "SN-100",
        LocationId = 5
    };
    private readonly Mock<IInstrumentRepository> _repository = new();
    private readonly Mock<IInstrumentModelRepository> _models = new();
    private readonly Mock<IWarehouseLocationRepository> _locations = new();
    private readonly UpdateInstrumentDto _dto = new()
    {
        PurchasePrice = 50000000,
        CurrentCostPrice = 50000000,
        Condition = "Used",
        Status = "Available",
        ModelId = 10,
        InstrumentTypeId = 1,
        SerialNumber = "SN-100",
        Notes = "updated"
    };
    private readonly UpdateInstrumentCommandHandler _handler;

    public InstrumentMaintenanceTests()
    {
        _repository.Setup(r => r.GetByIdAsync(100)).ReturnsAsync(_instrument);
        _models.Setup(r => r.ExistsAsync(10)).ReturnsAsync(true);
        _handler = new(_repository.Object, _models.Object, _locations.Object);
    }

    [Theory]
    [InlineData(50000001, 50000000)] // UT-INS-025
    [InlineData(50000000, 50000001)] // UT-INS-026
    public async Task ChangingIndividualPrice_RejectsUpdate(int purchase, int cost)
    {
        _dto.PurchasePrice = purchase;
        _dto.CurrentCostPrice = cost;
        var result = await _handler.Handle(new(100, _dto));
        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("không sửa giá riêng");
        _repository.Verify(r => r.UpdateAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData("SN-200", true, 409)] // UT-INS-027
    [InlineData("SN-100", false, 200)] // UT-INS-028
    public async Task EditingSerial_ExcludesCurrentInstrument(string serial, bool alreadyUsed, int expected)
    {
        _dto.SerialNumber = serial;
        _repository.Setup(r => r.ExistsBySerialNumberAsync(serial, 100, default)).ReturnsAsync(alreadyUsed);
        var result = await _handler.Handle(new(100, _dto));
        result.StatusCode.Should().Be(expected);
        _repository.Verify(r => r.ExistsBySerialNumberAsync(serial, 100, default), Times.Once);
        if (alreadyUsed)
        {
            result.Error.Should().Be("Số serial đã tồn tại");
            _instrument.Notes.Should().Be("old note");
            _repository.Verify(r => r.UpdateAsync(It.IsAny<Instrument>(), default), Times.Never);
        }
        else
        {
            result.Data!.SerialNumber.Should().Be("SN-100");
            result.Data.Notes.Should().Be("updated");
            _repository.Verify(r => r.UpdateAsync(_instrument, default), Times.Once);
        }
    }

    [Fact] // UT-INS-029
    public async Task MissingModel_RejectsUpdate()
    {
        _dto.ModelId = 9999;
        var result = await _handler.Handle(new(100, _dto));
        result.StatusCode.Should().Be(404);
        result.Error.Should().Be("Không tìm thấy model");
        _repository.Verify(r => r.UpdateAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData("Used", "Available")] // UT-INS-030
    [InlineData("Unrepairable", "PendingDisposal")] // UT-INS-031
    public async Task OccupiedTarget_KeepsOriginalLocation(string condition, string status)
    {
        _dto.LocationId = 9;
        _dto.Condition = condition;
        _dto.Status = status;
        _locations.Setup(r => r.ExistsAsync(9)).ReturnsAsync(true);
        _locations.Setup(r => r.GetByIdAsync(9)).ReturnsAsync(new WarehouseLocation { IsActive = true, LocationType = "INSTRUMENT" });
        _repository.Setup(r => r.GetOccupiedLocationIdsAsync(It.IsAny<IEnumerable<long>>(), 100, default)).ReturnsAsync(new HashSet<long> { 9 });
        var result = await _handler.Handle(new(100, _dto));
        result.StatusCode.Should().Be(409);
        result.Error.Should().Be("Mỗi ô chỉ được chứa một cây đàn");
        _instrument.LocationId.Should().Be(5);
        _repository.Verify(r => r.UpdateAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Theory]
    [InlineData("PendingDisposal")] // UT-INS-032
    [InlineData("Chờ thanh lý")] // UT-INS-033
    public async Task Disposal_UsesDedicatedRepositoryOperation(string status)
    {
        var result = await new UpdateInstrumentStatusCommandHandler(_repository.Object)
            .Handle(new(100, new()
            {
                Status = status
            }));
        result.StatusCode.Should().Be(200);
        _repository.Verify(r => r.MarkForDisposalAsync(_instrument, default), Times.Once);
        _repository.Verify(r => r.UpdateAsync(It.IsAny<Instrument>(), default), Times.Never);
    }

    [Fact] // UT-INS-034
    public async Task RepairStatus_PreservesCondition()
    {
        var result = await new UpdateInstrumentStatusCommandHandler(_repository.Object)
            .Handle(new(100, new()
            {
                Status = "Chờ sửa chữa"
            }));
        result.StatusCode.Should().Be(200);
        result.Data!.Status.Should().Be("Chờ sửa chữa");
        result.Data.Condition.Should().Be("Used");
        _repository.Verify(r => r.UpdateAsync(_instrument, default), Times.Once);
    }

    [Theory]
    [InlineData("XYZ", "Trạng thái không hợp lệ")] // UT-INS-035
    [InlineData("", "Trạng thái không được để trống")] // UT-INS-036
    public void InvalidStatus_FailsValidation(string status, string message)
    {
        var result = new UpdateInstrumentStatusCommandValidator().Validate(
            new UpdateInstrumentStatusCommand(100, new()
            {
                Status = status
            }));
        result.Errors.Should().Contain(e => e.PropertyName == "Dto.Status" && e.ErrorMessage == message);
    }

    [Theory]
    [InlineData(" bao tri dan ", "bao tri dan")] // UT-INS-037
    [InlineData(" ", null)] // UT-INS-038
    public async Task EditingNotes_NormalizesWhitespace(string input, string? expected)
    {
        var result = await new UpdateInstrumentNotesCommandHandler(_repository.Object)
            .Handle(new(100, new()
            {
                Notes = input
            }), default);
        result.StatusCode.Should().Be(200);
        result.Data!.Notes.Should().Be(expected);
        _instrument.Notes.Should().Be(expected);
        _repository.Verify(r => r.UpdateNotesAsync(_instrument, default), Times.Once);
    }

    [Theory]
    [InlineData(1000, true)] // UT-INS-039
    [InlineData(1001, false)] // UT-INS-040
    public async Task NotesLength_EnforcesThousandCharacterLimit(int length, bool valid)
    {
        var notes = new string('n', length);
        var command = new UpdateInstrumentNotesCommand(100, new()
        {
            Notes = notes
        });
        var validation = new UpdateInstrumentNotesCommandValidator().Validate(command);
        validation.IsValid.Should().Be(valid);
        if (valid)
        {
            var result = await new UpdateInstrumentNotesCommandHandler(_repository.Object).Handle(command, default);
            result.StatusCode.Should().Be(200);
            _instrument.Notes.Should().Be(notes);
            _repository.Verify(r => r.UpdateNotesAsync(_instrument, default), Times.Once);
        }
        else
        {
            validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be("Dto.Notes");
        }
    }

    [Theory]
    [InlineData(100, 204)] // UT-INS-041
    [InlineData(9999, 404)] // UT-INS-042
    public async Task Delete_SoftDeletesOnlyExistingInstrument(long id, int expected)
    {
        var result = await new DeleteInstrumentCommandHandler(_repository.Object).Handle(new(id));
        result.StatusCode.Should().Be(expected);
        _repository.Verify(r => r.UpdateAsync(It.Is<Instrument>(i => i == _instrument && i.Status == "Scrapped"), default),
            id == 100 ? Times.Once() : Times.Never());
    }
}
