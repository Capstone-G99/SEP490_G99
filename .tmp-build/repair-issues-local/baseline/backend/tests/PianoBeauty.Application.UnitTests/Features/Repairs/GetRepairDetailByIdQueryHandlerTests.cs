using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetRepairDetailByIdQueryHandlerTests
{
    private readonly Mock<IRepairDetailRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenRepairDetailDoesNotExist_ReturnsNotFound()
    {
        _repository.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairDetail?)null);
        var handler = new GetRepairDetailByIdQueryHandler(_repository.Object);

        var result = await handler.Handle(new(999), default);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenRepairDetailExists_ReturnsMappedDetail()
    {
        _repository.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>()))
            .ReturnsAsync(RepairTestData.Detail(5, description: "Replace felt"));
        var handler = new GetRepairDetailByIdQueryHandler(_repository.Object);

        var result = await handler.Handle(new(5), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.RepairDetailId.Should().Be(5);
        result.Data.Description.Should().Be("Replace felt");
    }
}
