using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetAllRepairDetailsQueryHandlerTests
{
    private readonly Mock<IRepairDetailRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenRepositoryIsEmpty_ReturnsEmptyList()
    {
        _repository.Setup(x => x.GetAllAsync(null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        var handler = new GetAllRepairDetailsQueryHandler(_repository.Object);

        var result = await handler.Handle(new(), default);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().BeEmpty();
    }

    [Fact]
    public async Task Handle_WhenStatusHasWhitespace_NormalizesStatusAndReturnsMappedDetails()
    {
        var detail = RepairTestData.Detail(5);
        _repository.Setup(x => x.GetAllAsync(1, "PENDING_REVIEW", It.IsAny<CancellationToken>()))
            .ReturnsAsync([detail]);
        var handler = new GetAllRepairDetailsQueryHandler(_repository.Object);

        var result = await handler.Handle(new(1, " pending_review "), default);

        result.Data.Should().ContainSingle();
        result.Data!.Single().RepairDetailId.Should().Be(5);
    }
}
