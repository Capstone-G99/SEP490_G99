using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetAllRepairPartsQueryHandlerTests
{
    private readonly Mock<IRepairPartRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenRepositoryIsEmpty_ReturnsEmptyList()
    {
        _repository.Setup(x => x.GetAllAsync(null, null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        var handler = new GetAllRepairPartsQueryHandler(_repository.Object);

        var result = await handler.Handle(new(), default);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().BeEmpty();
    }

    [Fact]
    public async Task Handle_WhenFiltersAreProvided_ForwardsFiltersAndMapsParts()
    {
        var part = RepairTestData.Part(7);
        _repository.Setup(x => x.GetAllAsync(1, 1, 10, It.IsAny<CancellationToken>()))
            .ReturnsAsync([part]);
        var handler = new GetAllRepairPartsQueryHandler(_repository.Object);

        var result = await handler.Handle(new(1, 1, 10), default);

        result.Data.Should().ContainSingle();
        result.Data!.Single().RepairPartId.Should().Be(7);
        result.Data!.Single().RepairOrderId.Should().Be(1);
        result.Data!.Single().InstrumentId.Should().Be(10);
    }
}
