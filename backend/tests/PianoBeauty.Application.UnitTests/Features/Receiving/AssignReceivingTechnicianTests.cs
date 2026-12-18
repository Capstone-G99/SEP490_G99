using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class AssignReceivingTechnicianTests
{
    [Theory]
    [InlineData(20, true, 1, 200)] // UT-REC-087
    [InlineData(null, true, 1, 200)] // UT-REC-088
    [InlineData(20, false, 1, 401)] // UT-REC-089
    [InlineData(20, true, 9999, 404)] // UT-REC-090
    public async Task Assign_RequiresAuthenticatedUserAndExistingRecord(
        int? technicianId,
        bool loggedIn,
        long id,
        int code)
    {
        var record = new ReceivingRecord { ReceivingRecordId = 1, AssignedTechnicianId = 10 };
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(record);
        var uow = new Mock<IUnitOfWork>();
        uow.SetupGet(u => u.ReceivingRecords).Returns(records.Object);
        var user = new Mock<ICurrentUserService>();
        user.SetupGet(u => u.IsAuthenticated).Returns(loggedIn);
        user.SetupGet(u => u.UserId).Returns(loggedIn ? 12L : null);

        var handler = new AssignReceivingTechnicianCommandHandler(uow.Object, user.Object);
        var result = await handler.Handle(new(id, new()
        {
            TechnicianId = technicianId
        }), default);

        result.StatusCode.Should().Be(code);
        if (code == 200)
        {
            record.AssignedTechnicianId.Should().Be(technicianId);
            result.Data!.AssignedTechnicianId.Should().Be(technicianId);
            records.Verify(r => r.UpdateAsync(record, default), Times.Once);
            uow.Verify(u => u.SaveChangesAsync(default), Times.Once);
        }
        else
        {
            record.AssignedTechnicianId.Should().Be(10);
            uow.Verify(u => u.SaveChangesAsync(default), Times.Never);
        }
    }
}
