using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetRepairPartByIdQueryHandlerTests
{
    private readonly Mock<IRepairPartRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenRepairPartDoesNotExist_ReturnsNotFound()
    {
        _repository.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairPart?)null);
        var handler = new GetRepairPartByIdQueryHandler(_repository.Object);

        var result = await handler.Handle(new(999), default);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenRepairPartExists_ReturnsMappedPart()
    {
        _repository.Setup(x => x.GetByIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(RepairTestData.Part(7));
        var handler = new GetRepairPartByIdQueryHandler(_repository.Object);

        var result = await handler.Handle(new(7), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.RepairPartId.Should().Be(7);
        result.Data.TotalCost.Should().Be(200);
    }
}
