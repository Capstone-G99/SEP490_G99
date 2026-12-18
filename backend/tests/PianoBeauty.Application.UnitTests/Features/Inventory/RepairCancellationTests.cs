using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class RepairCancellationTests
{
    [Theory]
    [InlineData("APPROVED", true, false, false, "CANCELLED")]
    [InlineData("APPROVED", true, true, false, "APPROVED")]
    [InlineData("IN_PROGRESS", true, true, false, "IN_PROGRESS")]
    [InlineData("APPROVED", false, false, false, "APPROVED")]
    [InlineData("IN_PROGRESS", false, false, false, "IN_PROGRESS")]
    [InlineData("PENDING", false, false, false, "CANCELLED")]
    [InlineData("PENDING_REVIEW", true, false, true, "PENDING_REVIEW")]
    [InlineData("COMPLETED", true, true, false, "COMPLETED")]
    public async Task CancellationUsesMaterialReceiptRatherThanInspectionReport(
        string status,
            bool needsParts,
            bool issued,
            bool previouslyReceived,
            string expected)
    {
        var order = new RepairOrder
        {
            RepairOrderId = 9,
            Status = status,
            IsMaterialsIssued = issued,
            MaterialsIssuedAt = previouslyReceived ? DateTime.UtcNow : null,
            Notes = "Existing report"
        };
        var parts = new Mock<IRepairPartRepository>();
        parts.Setup(x => x.GetAllAsync(null, 9, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(needsParts ? new List<RepairPart> { new() { RepairPartId = 1 } } : new List<RepairPart>());

        await RepairCancellation.ApplyAsync(order, "Cancelled sale", parts.Object, default);

        order.Status.Should().Be(expected);
        order.Notes.Should().StartWith("Existing report");
        var dto = RepairMappings.ToOrderDto(order);
        dto.IsSourceCancelled.Should().BeTrue();
        dto.CanContinueAfterCancellation.Should().Be(expected != "CANCELLED");
        var notes = order.Notes;
        await RepairCancellation.ApplyAsync(order, "Cancelled again", parts.Object, default);
        order.Notes.Should().Be(notes);
    }
}
