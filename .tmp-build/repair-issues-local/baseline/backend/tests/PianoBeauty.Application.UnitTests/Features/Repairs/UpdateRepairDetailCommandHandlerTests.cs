using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class UpdateRepairDetailCommandHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _orders = new();
    private readonly Mock<IRepairDetailRepository> _details = new();

    [Fact]
    public async Task Handle_WhenRepairDetailDoesNotExist_ReturnsNotFound()
    {
        _details.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((RepairDetail?)null);
        var handler = new UpdateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(999, Dto("IN_PROGRESS")), default);

        result.StatusCode.Should().Be(404);
        _orders.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_WhenTransitionIsInvalid_ReturnsConflict()
    {
        var order = RepairTestData.Order();
        var detail = RepairTestData.Detail(1, order);
        detail.Status = "PENDING";
        _details.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(detail);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var handler = new UpdateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(1, Dto("COMPLETED")), default);

        result.StatusCode.Should().Be(409);
        _details.Verify(x => x.UpdateAsync(It.IsAny<RepairDetail>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenTransitionIsValid_UpdatesDetail()
    {
        var order = RepairTestData.Order();
        var detail = RepairTestData.Detail(1, order);
        detail.Status = "PENDING";
        _details.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(detail);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _details.Setup(x => x.UpdateAsync(detail, It.IsAny<CancellationToken>())).Returns(Task.CompletedTask);
        var handler = new UpdateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(1, Dto("INSPECTING")), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("INSPECTING");
        result.Data.Description.Should().Be("Updated");
    }

    private static UpdateRepairDetailDto Dto(string status) => new() { Description = " Updated ", Status = status };
}
