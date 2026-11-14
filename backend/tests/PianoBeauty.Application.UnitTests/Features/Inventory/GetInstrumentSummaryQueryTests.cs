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
}
