using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Domain.UnitTests;

public class InventoryLifecycleMethodTests
{
    [Theory]
    [InlineData(null, "Used")]
    [InlineData(" GOOD ", "New")]
    [InlineData(" đã sửa chữa ", "Repaired")]
    [InlineData("ĐÀN CŨ", "Used")]
    [InlineData(" custom ", "custom")]
    public void NormalizeCondition_HandlesAliasesAndFallback(string? condition, string expected)
    {
        InventoryLifecycle.NormalizeCondition(condition).Should().Be(expected);
    }

    [Theory]
    [InlineData("New", "Available", false, "New")]
    [InlineData("Repaired", "Available", false, "Repaired")]
    [InlineData("Unrepairable", "PendingDisposal", false, "Unrepairable")]
    [InlineData("Used", "Repaired", false, "Repaired")]
    [InlineData("Used", "Reserved", true, "Repaired")]
    [InlineData("Used", "Chờ xuất", true, "Repaired")]
    [InlineData("Used", "Reserved", false, "Used")]
    [InlineData("Unknown", "Available", false, null)]
    public void GetReplacementGroup_UsesConditionAndReservationContext(
        string condition,
            string status,
            bool reservedForOrder,
            string? expected)
    {
        var instrument = new Instrument { Condition = condition, Status = status };

        InventoryLifecycle.GetReplacementGroup(instrument, reservedForOrder).Should().Be(expected);
    }

    [Theory]
    [InlineData(" MISSING ", true)]
    [InlineData("lost", true)]
    [InlineData("Thiếu", true)]
    [InlineData("Bị mất", true)]
    [InlineData("damaged", false)]
    [InlineData(null, false)]
    public void IsLostReport_RecognizesOnlyMissingStates(string? status, bool expected)
    {
        InventoryLifecycle.IsLostReport(status).Should().Be(expected);
    }

    [Theory]
    [InlineData(" DAMAGED ", true)]
    [InlineData("scratched", true)]
    [InlineData("Hư hỏng", true)]
    [InlineData("Trầy xước", true)]
    [InlineData("lost", false)]
    [InlineData(null, false)]
    public void IsDamageReport_RecognizesOnlyDamageStates(string? status, bool expected)
    {
        InventoryLifecycle.IsDamageReport(status).Should().Be(expected);
    }

    [Theory]
    [InlineData("New", "Available", 5, true)]
    [InlineData("New", "Available", null, false)]
    [InlineData("New", "Reserved", 5, false)]
    [InlineData("Used", "Out-for-repair", 5, true)]
    [InlineData("Used", "Under-repair", 5, false)]
    [InlineData("Used", "AwaitingRestock", 5, false)]
    [InlineData("Used", "PendingInspection", 5, false)]
    [InlineData("Unrepairable", "Chờ thanh lý", 5, true)]
    [InlineData("Unrepairable", "Available", 5, false)]
    public void CanIssue_RequiresLocationAndEligibleConditionStatus(
        string condition,
            string status,
            int? locationId,
            bool expected)
    {
        var instrument = new Instrument { Condition = condition, Status = status, LocationId = locationId };

        InventoryLifecycle.CanIssue(instrument).Should().Be(expected);
    }
}
