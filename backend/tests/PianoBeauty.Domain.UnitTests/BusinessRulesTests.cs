using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Domain.UnitTests;

public class BusinessRulesTests
{
    [Theory]
    // Outbound preparation accepts used stock and creates the technician task before picking.
    [InlineData("Used", "Out-for-repair", false, true)]
    [InlineData("Repaired", "Out-for-repair", false, true)]
    [InlineData("New", "Available", false, true)]
    [InlineData("Repaired", "Available", false, true)]
    [InlineData("Used", "Repaired", false, true)]
    [InlineData("Unrepairable", "PendingDisposal", false, false)]
    [InlineData("Unrepairable", "PendingDisposal", true, true)]
    [InlineData("Unrepairable", "Available", true, false)]
    [InlineData("New", "Reserved", false, false)]
    [InlineData("Repaired", "Sold", false, false)]
    public void OnlyEligibleInstrumentsCanBeIssued(
        string condition,
        string status,
        bool liquidation,
        bool expected)
    {
        InventoryLifecycle.CanIssue(new Instrument { Condition = condition, Status = status, LocationId = 1 }, liquidation).Should().Be(expected);
    }

    [Fact]
    public void AnInstrumentWithoutLocationCannotBeIssued() => InventoryLifecycle.CanIssue(new Instrument { Condition = "New", Status = "Available" }).Should().BeFalse();

    [Theory]
    [InlineData("Mới", "New")]
    [InlineData("Cũ", "Used")]
    [InlineData("Không thể sửa chữa", "Unrepairable")]
    public void ConditionAliasesUseOneGroupingKey(string input, string expected) => InventoryLifecycle.NormalizeCondition(input).Should().Be(expected);

    [Fact]
    public void MarginIsUndefinedAtZeroRevenue() => BusinessAccounting.Margin(0, 0).Should().BeNull();

    [Fact]
    public void NetMarginPreservesLoss() => BusinessAccounting.Margin(-20, 100).Should().Be(-20);

    [Fact]
    public void PartialPaymentRemainsUnpaid() => BusinessAccounting.PaymentStatus(100, 40).Should().Be("Unpaid");

    [Fact]
    public void FifoUsesArrivalDateAcrossPriceVersions()
    {
        var oldest = new Instrument
        {
            InstrumentId = 1,
            InventoryNumber = "OLD",
            ModelId = 2,
            Condition = "New",
            Status = "Available",
            LocationId = 1,
            ReceivedAt = new DateTime(2026, 1, 1),
            InstrumentPriceVersionId = 10,
            PurchasePrice = 200
        };
        var newest = new Instrument
        {
            InstrumentId = 2,
            ModelId = 2,
            Condition = "New",
            Status = "Available",
            LocationId = 1,
            ReceivedAt = new DateTime(2026, 2, 1),
            InstrumentPriceVersionId = 11,
            PurchasePrice = 100
        };
        InventoryLifecycle.FindFifoViolation([oldest, newest], [newest], false).Should().Be(oldest);
        InventoryLifecycle.FindFifoViolation([oldest, newest], [oldest], false).Should().BeNull();
    }
}
