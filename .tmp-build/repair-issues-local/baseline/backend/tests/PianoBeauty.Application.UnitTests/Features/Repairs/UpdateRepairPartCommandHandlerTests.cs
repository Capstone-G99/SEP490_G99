using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class UpdateRepairPartCommandHandlerTests
{
    private readonly Mock<IRepairPartRepository> _parts = new();

    [Fact]
    public async Task Handle_WhenRepairPartDoesNotExist_ReturnsNotFound()
    {
        _parts.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((RepairPart?)null);

        var result = await new UpdateRepairPartCommandHandler(_parts.Object).Handle(new(999, Dto()), default);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenRepairOrderIsMissing_ReturnsNotFound()
    {
        var part = RepairTestData.Part(1);
        part.RepairDetail.RepairOrder = null!;
        _parts.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(part);

        var result = await new UpdateRepairPartCommandHandler(_parts.Object).Handle(new(1, Dto()), default);

        result.StatusCode.Should().Be(404);
    }

    [Theory]
    [InlineData("IN_PROGRESS", false)]
    [InlineData("COMPLETED", false)]
    [InlineData("APPROVED", true)]
    public async Task Handle_WhenPartIsImmutable_ReturnsConflict(string status, bool issued)
    {
        var part = RepairTestData.Part(1);
        part.RepairDetail.RepairOrder.Status = status;
        part.RepairDetail.RepairOrder.IsMaterialsIssued = issued;
        _parts.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(part);

        var result = await new UpdateRepairPartCommandHandler(_parts.Object).Handle(new(1, Dto()), default);

        result.StatusCode.Should().Be(409);
        _parts.Verify(x => x.UpdateAndRecalculateAsync(It.IsAny<RepairPart>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenInputIsValid_UpdatesPartAndRecalculatesTotal()
    {
        var part = RepairTestData.Part(1);
        _parts.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(part);
        _parts.Setup(x => x.UpdateAndRecalculateAsync(part, It.IsAny<CancellationToken>())).Returns(Task.CompletedTask);

        var result = await new UpdateRepairPartCommandHandler(_parts.Object).Handle(new(1, Dto()), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.PartName.Should().Be("New felt");
        result.Data.TotalCost.Should().Be(300);
    }

    private static UpdateRepairPartDto Dto() => new() { PartName = " New felt ", Quantity = 3, UnitCost = 100 };
}
