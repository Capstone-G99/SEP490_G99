using FluentAssertions;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests;

public sealed class RepairRulesTests
{
    [Theory]
    [InlineData("PENDING")]
    [InlineData("NOT_FOUND")]
    [InlineData("INSPECTING")]
    [InlineData("PENDING_REVIEW")]
    [InlineData("REJECTED")]
    [InlineData("APPROVED")]
    [InlineData("IN_PROGRESS")]
    [InlineData("PENDING_QA")]
    [InlineData("COMPLETED")]
    [InlineData("UNREPAIRABLE")]
    [InlineData("CANCELLED")]
    [InlineData("pending")]
    [InlineData("  IN_PROGRESS  ")]
    public void IsValidStatus_AcceptsAllWhitelistedStatuses(string status)
    {
        RepairRules.IsValidStatus(status).Should().BeTrue();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("UNKNOWN")]
    [InlineData("INPROGRESS")]
    public void IsValidStatus_RejectsUnknownStatuses(string? status)
    {
        RepairRules.IsValidStatus(status).Should().BeFalse();
    }

    [Theory]
    [InlineData("PENDING", "INSPECTING", true)]
    [InlineData("PENDING", "NOT_FOUND", true)]
    [InlineData("INSPECTING", "NOT_FOUND", false)]
    [InlineData("PENDING_REVIEW", "NOT_FOUND", false)]
    [InlineData("IN_PROGRESS", "NOT_FOUND", false)]
    [InlineData("COMPLETED", "NOT_FOUND", false)]
    [InlineData("PENDING", "CANCELLED", true)]
    [InlineData("PENDING", "IN_PROGRESS", false)]
    [InlineData("INSPECTING", "PENDING_REVIEW", true)]
    [InlineData("PENDING_REVIEW", "APPROVED", true)]
    [InlineData("PENDING_REVIEW", "REJECTED", true)]
    [InlineData("APPROVED", "IN_PROGRESS", true)]
    [InlineData("IN_PROGRESS", "PENDING_QA", true)]
    [InlineData("PENDING_QA", "COMPLETED", true)]
    [InlineData("PENDING_QA", "IN_PROGRESS", true)]
    [InlineData("COMPLETED", "CANCELLED", false)]
    [InlineData("REJECTED", "APPROVED", false)]
    [InlineData("CANCELLED", "PENDING", false)]
    [InlineData("PENDING", "PENDING", true)]
    [InlineData("INSPECTING", "CANCELLED", true)]
    [InlineData("PENDING_REVIEW", "INSPECTING", true)]
    [InlineData("APPROVED", "PENDING_REVIEW", true)]
    [InlineData("IN_PROGRESS", "CANCELLED", true)]
    [InlineData("PENDING_QA", "INSPECTING", true)]
    [InlineData("PENDING_QA", "CANCELLED", true)]
    [InlineData("NOT_FOUND", "INSPECTING", false)]
    [InlineData("UNREPAIRABLE", "IN_PROGRESS", false)]
    public void CanTransition_EnforcesLifecycleStateMachine(
        string current, string next, bool expected)
    {
        RepairRules.CanTransition(current, next).Should().Be(expected);
    }

    [Fact]
    public void CanTransition_TreatsCaseAndWhitespaceAsInsensitive()
    {
        RepairRules.CanTransition("  pending ", "INSPECTING").Should().BeTrue();
    }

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
        var instrument = new Instrument { Condition = "  used  " };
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

    [Theory]
    [InlineData(2.00, 1500.50, 3001.00)]
    [InlineData(3.00, 0.10, 0.30)]
    [InlineData(1.00, 369.197, 369.20)]
    [InlineData(2.00, 369.195, 738.39)]
    [InlineData(5.00, 0.00, 0.00)]
    [InlineData(1.00, 1.005, 1.01)]
    public void CalculateRepairPartTotal_RoundsAwayFromZero(
        decimal quantity, decimal unitCost, decimal expected)
    {
        RepairRules.CalculateRepairPartTotal(quantity, unitCost).Should().Be(expected);
    }
}
