using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class CreateRepairDetailCommandHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _orders = new();
    private readonly Mock<IRepairDetailRepository> _details = new();

    [Fact]
    public async Task Handle_WhenRepairOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((RepairOrder?)null);
        var handler = new CreateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(new()
        {
            RepairOrderId = 999,
            Description = "Inspect"
        }), default);

        result.StatusCode.Should().Be(404);
        _details.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("COMPLETED")]
    [InlineData("UNREPAIRABLE")]
    [InlineData("CANCELLED")]
    public async Task Handle_WhenRepairOrderIsClosed_ReturnsConflict(string status)
    {
        var order = RepairTestData.Order();
        order.Status = status;
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var handler = new CreateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(new()
        {
            RepairOrderId = 1,
            Description = "Inspect"
        }), default);

        result.StatusCode.Should().Be(409);
        _details.Verify(x => x.AddAsync(It.IsAny<RepairDetail>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenInputIsValid_CreatesPendingDetail()
    {
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(RepairTestData.Order());
        _details.Setup(x => x.AddAsync(It.IsAny<RepairDetail>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairDetail detail, CancellationToken _) => { detail.RepairDetailId = 5; return detail; });
        var handler = new CreateRepairDetailCommandHandler(_orders.Object, _details.Object);

        var result = await handler.Handle(new(new CreateRepairDetailDto
        {
            RepairOrderId = 1,
            RepairType = "  Mechanical  ",
            Description = "  Replace felt  ",
            Notes = "  note  "
        }), default);

        result.StatusCode.Should().Be(201);
        result.Data!.Status.Should().Be("PENDING");
        result.Data.RepairType.Should().Be("Mechanical");
        result.Data.Description.Should().Be("Replace felt");
    }
}
