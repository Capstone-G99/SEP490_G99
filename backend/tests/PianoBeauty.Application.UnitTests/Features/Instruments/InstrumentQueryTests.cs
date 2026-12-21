using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Instruments.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Instruments;

public class InstrumentQueryTests
{
    private readonly Mock<IInstrumentRepository> _repository = new();
    private readonly Instrument _first = new()
    {
        InstrumentId = 100,
        InstrumentTypeId = 1,
        ModelId = 10,
        Status = "Available",
        Condition = "New",
        LocationId = 5,
        InstrumentType = new()
        {
            InstrumentTypeId = 1,
            TypeName = "Piano"
        },
        Model = new()
        {
            ModelId = 10,
            ModelName = "U3",
            BrandId = 1,
            Brand = new()
            {
                BrandId = 1,
                BrandName = "Yamaha"
            }
        },
        Location = new()
        {
            LocationId = 5,
            LocationCode = "A01",
            LocationName = "Grand",
            Zone = "Grand",
            Aisle = "A-01"
        }
    };
    private readonly Instrument _second = new()
    {
        InstrumentId = 101,
        InstrumentTypeId = 2,
        ModelId = 11,
        Status = "Reserved",
        Condition = "Used",
        LocationId = 6,
        Model = new()
        {
            BrandId = 2,
            Brand = new()
            {
                BrandId = 2,
                BrandName = "Other"
            }
        },
        Location = new()
        {
            Zone = "Upright",
            Aisle = "B-01"
        }
    };

    [Fact] // UT-INS-040
    public Task List_FiltersBySearchBeforeCounting() => AssertFilteredInstrument(new(Search: "yamaha"), 100);

    [Fact] // UT-INS-041
    public Task List_FiltersByZoneAndAisleBeforeCounting() =>
        AssertFilteredInstrument(new(LocationZone: "Grand", LocationAisle: "A-01"), 100);

    [Fact] // UT-INS-042
    public Task List_FiltersByLocationBeforeCounting() => AssertFilteredInstrument(new(LocationId: 5), 100);

    [Fact] // UT-INS-043
    public Task List_FiltersByConditionBeforeCounting() => AssertFilteredInstrument(new(Condition: "Cũ"), 101);

    [Fact] // UT-INS-044
    public Task List_FiltersByStatusBeforeCounting() => AssertFilteredInstrument(new(Status: "Có sẵn"), 100);

    [Fact] // UT-INS-045
    public Task List_FiltersByModelBeforeCounting() => AssertFilteredInstrument(new(ModelId: 10), 100);

    [Fact] // UT-INS-046
    public Task List_FiltersByBrandBeforeCounting() => AssertFilteredInstrument(new(BrandId: 1), 100);

    [Fact] // UT-INS-047
    public Task List_FiltersByTypeBeforeCounting() => AssertFilteredInstrument(new(TypeId: 1), 100);

    private async Task AssertFilteredInstrument(GetAllInstrumentsQuery query, long expectedId)
    {
        _repository.Setup(r => r.GetAllAsync()).ReturnsAsync([_first, _second]);
        var result = await new GetAllInstrumentsQueryHandler(_repository.Object).Handle(query, default);
        result.StatusCode.Should().Be(200);
        result.Data!.Total.Should().Be(1);
        result.Data.Items.Should().ContainSingle().Which.InstrumentId.Should().Be(expectedId);
    }

    [Fact] // UT-INS-051
    public async Task List_ClampsPageAndSizeBeforeTakingItems()
    {
        var instruments = Enumerable
            .Range(1, 501)
            .Select(id => new Instrument { InstrumentId = id })
            .ToList();
        _repository.Setup(r => r.GetAllAsync()).ReturnsAsync(instruments);
        var result = await new GetAllInstrumentsQueryHandler(_repository.Object).Handle(new(Page: 0, PageSize: 1000), default);
        result.Data!.Page.Should().Be(1);
        result.Data.PageSize.Should().Be(500);
        result.Data.Items.Should().HaveCount(500);
        result.Data.Total.Should().Be(501);
    }

    [Fact] // UT-INS-052
    public async Task Detail_MapsTypeModelBrandAndLocation()
    {
        _repository.Setup(r => r.GetByIdWithDetailsAsync(100)).ReturnsAsync(_first);
        var result = await new GetInstrumentByIdQueryHandler(_repository.Object).Handle(new(100), default);
        result.StatusCode.Should().Be(200);
        var dto = result.Data!;
        dto.InstrumentType!.TypeName.Should().Be("Piano");
        dto.Model!.ModelName.Should().Be("U3");
        dto.Model.Brand!.BrandName.Should().Be("Yamaha");
        dto.Location!.LocationId.Should().Be(5);
        dto.LocationCode.Should().Be("A01");
        dto.LocationName.Should().Be("Grand");
    }

    [Fact] // UT-INS-053
    public async Task Detail_MissingInstrumentReturnsNotFound()
    {
        var result = await new GetInstrumentByIdQueryHandler(_repository.Object).Handle(new(9999), default);
        result.StatusCode.Should().Be(404);
        result.Error.Should().Be("Không tìm thấy nhạc cụ");
    }
}
