using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class ValidateReceivingSerialsTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IInstrumentRepository> _stock = new();
    private readonly Mock<IReceivingInstrumentRepository> _lines = new();
    private readonly ValidateReceivingSerialsQueryHandler _handler;

    public ValidateReceivingSerialsTests()
    {
        _uow.SetupGet(u => u.Instruments).Returns(_stock.Object);
        _uow.SetupGet(u => u.ReceivingInstruments).Returns(_lines.Object);
        _stock.Setup(r => r.FindExistingSerialNumbersAsync(It.IsAny<IEnumerable<string>>(), null, default))
            .ReturnsAsync((IEnumerable<string> inputs, IReadOnlyCollection<long>? _, CancellationToken _) =>
                inputs.Where(s => s == "SN-DB").ToHashSet());
        _lines.Setup(r => r.FindExistingSerialNumbersAsync(It.IsAny<IEnumerable<string>>(), null, default))
            .ReturnsAsync((IEnumerable<string> inputs, IEnumerable<long>? _, CancellationToken _) =>
                inputs.Where(s => s == "SN-R").ToHashSet());
        _handler = new(_uow.Object);
    }

    [Theory]
    [InlineData("NEW-1", "NEW-2", null, null)] // UT-REC-049
    [InlineData("A", "a ", "A", null)] // UT-REC-051
    [InlineData("SN-DB", "", null, "SN-DB")] // UT-REC-052
    [InlineData("SN-R", "", null, "SN-R")] // UT-REC-053
    public async Task Validate_DistinguishesListDuplicatesFromExistingSerials(
        string first,
        string second,
        string? duplicate,
        string? existing)
    {
        var result = await _handler.Handle(new(1, new()
        {
            SerialNumbers = [first, second]
        }), default);
        var dto = result.Data!;
        dto.IsValid.Should().Be(duplicate == null && existing == null);
        dto.DuplicatedSerials.Should().Equal(duplicate == null ? Array.Empty<string>() : [duplicate]);
        dto.ExistingSerialsInDb.Should().Equal(existing == null ? Array.Empty<string>() : [existing]);
        dto.Errors.Should().HaveCount(dto.IsValid ? 0 : 1);
        if (existing == "SN-R")
            dto.Errors.Single().Should().Contain("phiếu nhập kho");
    }

    [Theory]
    [InlineData(false)] // UT-REC-050
    [InlineData(true)] // UT-REC-055
    public async Task EmptyInput_SkipsBothLookups(bool whitespace)
    {
        var result = await _handler.Handle(new(1, new()
        {
            SerialNumbers = whitespace ? [" ", ""] : []
        }), default);
        result.Data!.IsValid.Should().BeTrue();
        result.Data.Errors.Should().BeEmpty();
        _stock.VerifyNoOtherCalls();
        _lines.VerifyNoOtherCalls();
    }

    [Fact] // UT-REC-054
    public async Task EditingEntry_ExcludesOnlyItsPendingLine()
    {
        var record = new ReceivingRecord
        {
            QuantityEntries = [new() { ReceivingQuantityEntryId = 7, BatchItemId = 5, ContainerName = "A", Quantity = 1, InstrumentTypeId = 2, ModelId = 3 }],
            Instruments = [
                new() { ReceivingInstrumentId = 22, InstrumentTypeId = 2, ModelId = 3, InspectionResult = "Pending", Notes = "Container: B" },
                new() { ReceivingInstrumentId = 21, InstrumentTypeId = 2, ModelId = 3, InspectionResult = "Pending", Notes = "Container: A" }
            ]
        };
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        _uow.SetupGet(u => u.ReceivingRecords).Returns(records.Object);
        _lines.Setup(r => r.FindExistingSerialNumbersAsync(
                It.Is<IEnumerable<string>>(s => s.SequenceEqual(new[] { "OWN" })),
                It.Is<IEnumerable<long>>(ids => ids.SequenceEqual(new long[] { 21 })),
                    default))
            .ReturnsAsync(new HashSet<string>());
        var result = await _handler.Handle(new(1, new()
        {
            CurrentEntryId = 7,
            SerialNumbers = ["OWN"]
        }), default);
        result.Data!.IsValid.Should().BeTrue();
        result.Data.ExistingSerialsInDb.Should().BeEmpty();
    }
}
