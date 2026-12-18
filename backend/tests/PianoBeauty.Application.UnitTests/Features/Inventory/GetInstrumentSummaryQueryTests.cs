using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Instruments.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class GetInstrumentSummaryQueryTests
{
    [Fact]
    public async Task StatusSuggestions_RespectScopeAndCanBeUsedToFilterInstruments()
    {
        var repository = new Mock<IInstrumentRepository>();
        repository.Setup(repo => repo.GetAllAsync()).ReturnsAsync(new Instrument[]
        {
            new() { InstrumentId = 1, InstrumentTypeId = 10, Condition = "New", Status = "Có sẵn" },
            new() { InstrumentId = 2, InstrumentTypeId = 10, Condition = "New", Status = "Available" },
            new() { InstrumentId = 3, InstrumentTypeId = 10, Condition = "Used", Status = "Available" },
            new() { InstrumentId = 4, InstrumentTypeId = 10, Condition = "New", Status = "Sold" },
            new() { InstrumentId = 5, InstrumentTypeId = 20, Condition = "New", Status = "Lost" },
        });

        var summary = await new GetInstrumentSummaryQueryHandler(repository.Object)
            .Handle(new GetInstrumentSummaryQuery(TypeId: 10), CancellationToken.None);
        summary.Data!.Statuses.Should().BeEquivalentTo(new[] { "Available", "Out-for-repair", "Sold" });

        var waiting = await new GetAllInstrumentsQueryHandler(repository.Object)
            .Handle(new GetAllInstrumentsQuery(TypeId: 10, Status: "Out-for-repair"), CancellationToken.None);
        waiting.Data!.Items.Select(item => item.InstrumentId).Should().Equal(3L);
    }

    [Theory]
    [InlineData(null, 8, 3, 2, 1, 1, 1)] // UT-INS-054
    [InlineData(1, 6, 2, 1, 1, 1, 1)] // UT-INS-055
    public async Task Summary_CountsMatchingInstrumentsByConditionAndStatus(
        int? type,
        int total,
        int available,
            int repair,
            int reserved,
            int damaged,
            int lost)
    {
        var data = new (long Type, string Condition, string Status)[]
        {
            (1, "New", "Available"), (1, "New", "Available"), (2, "New", "Available"),
            (1, "Used", "Out-for-repair"), (2, "Used", "Out-for-repair"), (1, "New", "Reserved"),
            (1, "Damaged", "Held"), (1, "Lost", "Held")
        };
        var repository = new Mock<IInstrumentRepository>();
        repository.Setup(r => r.GetAllAsync()).ReturnsAsync(data
            .Select(x => new Instrument
        {
            InstrumentTypeId = x.Type,
            Condition = x.Condition,
            Status = x.Status
        })
            .ToArray());
        var result = await new GetInstrumentSummaryQueryHandler(repository.Object).Handle(new(TypeId: type), default);
        result.StatusCode.Should().Be(200);
        result.Data.Should().BeEquivalentTo(new
        {
            Total = total,
            Available = available,
            OutForRepair = repair,
            Reserved = reserved,
            Damaged = damaged,
            Lost = lost
        });
    }
}
