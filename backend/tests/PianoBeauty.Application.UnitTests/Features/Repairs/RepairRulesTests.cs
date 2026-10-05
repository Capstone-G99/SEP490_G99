using FluentAssertions;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests;

/// <summary>
/// Pure-function tests for <see cref="RepairRules"/>. The class lives in
/// Application.Features.Repairs.DTOs (KAN-30, KAN-32) and has no I/O
/// dependencies, so it can be tested without mocks or a database.
/// </summary>
public sealed class RepairRulesTests
{
    // ---------- IsValidStatus ----------

    [Theory]
    [InlineData("PENDING")]
    [InlineData("IN_PROGRESS")]
    [InlineData("COMPLETED")]
    [InlineData("CANCELLED")]
    [InlineData("pending")]      // case-insensitive
    [InlineData("  IN_PROGRESS  ")] // trim whitespace
    public void IsValidStatus_AcceptsAllWhitelistedStatuses(string status)
    {
        RepairRules.IsValidStatus(status).Should().BeTrue(
            $"'{status}' is a documented repair order status");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("UNKNOWN")]
    [InlineData("INPROGRESS")] // typo, no underscore
    public void IsValidStatus_RejectsUnknownStatuses(string? status)
    {
        RepairRules.IsValidStatus(status).Should().BeFalse(
            $"'{status ?? "<null>"}' is not in the whitelist");
    }

    // ---------- CanTransition (lifecycle state machine) ----------

    [Theory]
    [InlineData("PENDING", "IN_PROGRESS", true)]
    [InlineData("PENDING", "CANCELLED", true)]
    [InlineData("PENDING", "COMPLETED", false)]  // not allowed — must go via IN_PROGRESS
    [InlineData("IN_PROGRESS", "COMPLETED", true)]
    [InlineData("IN_PROGRESS", "CANCELLED", true)]
    [InlineData("IN_PROGRESS", "PENDING", false)] // cannot roll back
    [InlineData("COMPLETED", "CANCELLED", false)] // terminal
    [InlineData("COMPLETED", "IN_PROGRESS", false)]
    [InlineData("CANCELLED", "PENDING", false)]   // terminal
    [InlineData("PENDING", "PENDING", true)]      // same-state idempotent
    public void CanTransition_EnforcesLifecycleStateMachine(
        string current, string next, bool expected)
    {
        RepairRules.CanTransition(current, next).Should().Be(expected);
    }

    [Fact]
    public void CanTransition_TreatsCaseAndWhitespaceAsInsensitive()
    {
        RepairRules.CanTransition("  pending ", "IN_PROGRESS").Should().BeTrue();
    }

    // ---------- IsUsedInstrument ----------

    [Fact]
    public void IsUsedInstrument_True_WhenConditionIsUsed()
    {
        var instrument = new Instrument
        {
            Condition = "USED",
            Status = "AVAILABLE"
        };

        RepairRules.IsUsedInstrument(instrument).Should().BeTrue();
    }

    [Fact]
    public void IsUsedInstrument_True_WhenConditionIsUsedLowerCaseAndPadded()
    {
        // The rule trims and case-folds via OrdinalIgnoreCase.
        var instrument = new Instrument
        {
            Condition = "  used  "
        };

        RepairRules.IsUsedInstrument(instrument).Should().BeTrue();
    }

    [Fact]
    public void IsUsedInstrument_False_ForNewInstrument()
    {
        var instrument = new Instrument { Condition = "NEW" };

        RepairRules.IsUsedInstrument(instrument).Should().BeFalse();
    }

    [Fact]
    public void IsUsedInstrument_False_WhenConditionIsNull()
    {
        var instrument = new Instrument { Condition = null! };

        RepairRules.IsUsedInstrument(instrument).Should().BeFalse();
    }

    // ---------- CalculateRepairPartTotal (currency rounding) ----------

    [Theory]
    [InlineData(2.00, 1500.50, 3001.00)]    // whole
    [InlineData(3.00, 0.10, 0.30)]           // 0.3 not 0.30000000000000004
    [InlineData(1.00, 369.197, 369.20)]      // 3-decimal rounds to 2 — AwayFromZero
    [InlineData(2.00, 369.195, 738.39)]      // .5 rounds AWAY from zero (banker-proof)
    [InlineData(5.00, 0.00, 0.00)]           // zero
    public void CalculateRepairPartTotal_RoundsAwayFromZero(
        decimal quantity, decimal unitCost, decimal expected)
    {
        RepairRules.CalculateRepairPartTotal(quantity, unitCost)
            .Should().Be(expected);
    }
}