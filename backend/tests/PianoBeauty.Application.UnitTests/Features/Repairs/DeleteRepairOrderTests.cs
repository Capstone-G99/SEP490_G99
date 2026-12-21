using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public class DeleteRepairOrderTests
{
    [Theory]
    [InlineData(null, false, false, 404)] // UT-REP-001
    [InlineData("COMPLETED", true, false, 409)] // UT-REP-002
    public async Task Delete_RejectsMissingOrIneligibleRepair(string? status, bool started, bool materialsIssued, int code)
    {
        var id = status is null ? 999 : 1;
        var repository = new Mock<IRepairOrderRepository>(MockBehavior.Strict);
        repository.Setup(r => r.GetByIdAsync(id, default)).ReturnsAsync(status is null ? null : new RepairOrder
        {
            RepairOrderId = id,
            Status = status,
            StartDate = started ? new DateTime(2026, 12, 15) : null,
            IsMaterialsIssued = materialsIssued
        });

        var result = await new DeleteRepairOrderCommandHandler(repository.Object).Handle(new(id), default);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(code);
        repository.Verify(r => r.GetByIdAsync(id, default), Times.Once);
        repository.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(true, 204)] // UT-REP-003
    public async Task Delete_CancelsPendingRepairOnlyWhenRepositoryConfirmsEligibility(bool cancelled, int code)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var order = new RepairOrder { RepairOrderId = 1, Status = "PENDING" };
        var repository = new Mock<IRepairOrderRepository>(MockBehavior.Strict);
        repository.Setup(r => r.GetByIdAsync(1, ct)).ReturnsAsync(order);
        repository.Setup(r => r.TryCancelPendingAsync(order, ct)).ReturnsAsync(cancelled);

        var result = await new DeleteRepairOrderCommandHandler(repository.Object).Handle(new(1), ct);

        result.IsSuccess.Should().Be(cancelled);
        result.StatusCode.Should().Be(code);
        repository.Verify(r => r.TryCancelPendingAsync(order, ct), Times.Once);
    }
}
