using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetRepairOrderByIdQueryHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _orders = new();
    private readonly Mock<IRepairDetailRepository> _details = new();

    [Fact]
    public async Task Handle_WhenRepairOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairOrder?)null);
        var handler = new GetRepairOrderByIdQueryHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(999), default);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        _details.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_WhenRepairOrderExists_ReturnsOrderWithDetails()
    {
        var order = RepairTestData.Order();
        var details = new List<RepairDetail>
        {
            RepairTestData.Detail(2, order, "Second"),
            RepairTestData.Detail(1, order, "First")
        };
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _details.Setup(x => x.GetAllAsync(1, null, It.IsAny<CancellationToken>())).ReturnsAsync(details);
        var handler = new GetRepairOrderByIdQueryHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.RepairOrderId.Should().Be(1);
        result.Data.Details
            .Select(x => x.RepairDetailId)
            .Should()
            .ContainInOrder(1, 2);
    }
}
