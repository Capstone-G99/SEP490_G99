using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class DeleteRepairPartCommandHandlerTests
{
    [Fact]
    public async Task Handle_WhenRepairPartDoesNotExist_ReturnsNotFound()
    {
        var repository = new Mock<IRepairPartRepository>();
        repository.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((RepairPart?)null);

        var result = await new DeleteRepairPartCommandHandler(repository.Object).Handle(new(999), default);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenRepairPartExists_ReturnsConflictAndPreservesHistory()
    {
        var repository = new Mock<IRepairPartRepository>();
        repository.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(RepairTestData.Part(1));

        var result = await new DeleteRepairPartCommandHandler(repository.Object).Handle(new(1), default);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("dữ liệu lịch sử");
        repository.Verify(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>()), Times.Once);
        repository.VerifyNoOtherCalls();
    }
}
