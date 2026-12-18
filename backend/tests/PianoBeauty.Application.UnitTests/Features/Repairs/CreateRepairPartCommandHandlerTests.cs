using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class CreateRepairPartCommandHandlerTests
{
    private readonly Mock<IRepairDetailRepository> _details = new();
    private readonly Mock<IRepairOrderRepository> _orders = new();
    private readonly Mock<IRepairPartRepository> _parts = new();

    [Fact]
    public async Task Handle_WhenRepairDetailDoesNotExist_ReturnsNotFound()
    {
        _details.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((RepairDetail?)null);
        var handler = new CreateRepairPartCommandHandler(_details.Object, _orders.Object, _parts.Object);

        var result = await handler.Handle(new(Dto(999)), default);

        result.StatusCode.Should().Be(404);
        _parts.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("IN_PROGRESS", false)]
    [InlineData("PENDING_QA", false)]
    [InlineData("COMPLETED", false)]
    [InlineData("APPROVED", true)]
    public async Task Handle_WhenOrderCannotAcceptParts_ReturnsConflict(string status, bool issued)
    {
        var order = RepairTestData.Order();
        order.Status = status;
        order.IsMaterialsIssued = issued;
        var detail = RepairTestData.Detail(1, order);
        _details.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(detail);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var handler = new CreateRepairPartCommandHandler(_details.Object, _orders.Object, _parts.Object);

        var result = await handler.Handle(new(Dto(1)), default);

        result.StatusCode.Should().Be(409);
        _parts.Verify(x => x.AddAndRecalculateAsync(It.IsAny<RepairPart>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenInputIsValid_CreatesPartAndCalculatesTotal()
    {
        var order = RepairTestData.Order();
        var detail = RepairTestData.Detail(1, order);
        _details.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(detail);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _parts.Setup(x => x.AddAndRecalculateAsync(It.IsAny<RepairPart>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairPart part, CancellationToken _) =>
            {
                part.RepairPartId = 7;
                part.RepairDetail = detail;
                return part;
            });
        var handler = new CreateRepairPartCommandHandler(_details.Object, _orders.Object, _parts.Object);

        var result = await handler.Handle(new(Dto(1)), default);

        result.StatusCode.Should().Be(201);
        result.Data!.Quantity.Should().Be(2);
        result.Data.UnitCost.Should().Be(125);
        result.Data.TotalCost.Should().Be(250);
    }

    private static CreateRepairPartDto Dto(long detailId) => new()
    {
        RepairDetailId = detailId,
        PartName = " Felt ",
        Quantity = 2,
        UnitCost = 125
    };
}
