using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public class DeleteRepairOrderTests
{
    [Theory]
    [InlineData(null, 404)] // UsedRepair UTC040
    [InlineData("COMPLETED", 409)] // UsedRepair UTC041
    [InlineData("PENDING", 409)] // UsedRepair UTC042
    public async Task Delete_PreservesRepairHistory(string? status, int code)
    {
        var repository = new Mock<IRepairOrderRepository>(MockBehavior.Strict);
        repository.Setup(r => r.GetByIdAsync(1, default))
            .ReturnsAsync(status == null ? null : new RepairOrder { RepairOrderId = 1, Status = status });
        var result = await new DeleteRepairOrderCommandHandler(repository.Object).Handle(new(1), default);
        result.StatusCode.Should().Be(code);
        if (status != null)
            result.Error.Should().Contain("dữ liệu lịch sử");
        repository.Verify(r => r.GetByIdAsync(1, default), Times.Once);
        repository.VerifyNoOtherCalls();
    }
}
