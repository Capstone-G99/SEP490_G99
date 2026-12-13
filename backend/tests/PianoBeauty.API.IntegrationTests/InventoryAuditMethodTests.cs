using System.Text.Json.Nodes;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

// Tests call the two production methods directly without a host or database.
public class InventoryAuditMethodTests
{
    [Theory]
    [InlineData("found", true, true)]
    [InlineData("not_found", true, true)]
    [InlineData("replacement_found", true, true)]
    [InlineData("pending", true, false)]
    [InlineData(null, true, false)]
    [InlineData("found", false, false)]
    [InlineData("not_found", null, false)]
    public void HasCompletedTrace_RequiresEnabledTraceAndTerminalOutcome(
        string? outcome, bool? enabled, bool expected)
    {
        var report = new JsonObject
        {
            ["instrumentResults"] = new JsonObject
            {
                ["21"] = new JsonObject { ["locationTrace"] = new JsonObject
                    { ["enabled"] = enabled, ["outcome"] = outcome } }
            }
        };

        InventoryAuditInstrumentLocations.HasCompletedTrace(report).Should().Be(expected);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"instrumentResults\":[]}")]
    [InlineData("{\"instrumentResults\":{}}")]
    [InlineData("{\"instrumentResults\":{\"21\":{\"status\":\"lost\"}}}")]
    public void HasCompletedTrace_ReturnsFalseWithoutInstrumentTrace(string json)
    {
        InventoryAuditInstrumentLocations.HasCompletedTrace(JsonNode.Parse(json)!.AsObject())
            .Should().BeFalse();
    }

    [Fact]
    public void HasCompletedTrace_MatchesLaterInstrumentWhenFirstTraceIsPending()
    {
        var report = new JsonObject
        {
            ["instrumentResults"] = new JsonObject
            {
                ["21"] = new JsonObject { ["locationTrace"] = new JsonObject
                    { ["enabled"] = true, ["outcome"] = "pending" } },
                ["22"] = new JsonObject { ["locationTrace"] = new JsonObject
                    { ["enabled"] = true, ["outcome"] = "found" } }
            }
        };

        InventoryAuditInstrumentLocations.HasCompletedTrace(report).Should().BeTrue();
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("[{\"itemKey\":\"ACCESSORY:8\",\"delta\":-2}]")]
    public void Stamp_CopiesAppliedChangesAndClearsPreviousTaskError(string changesJson)
    {
        var task = new JsonObject
        {
            ["stockApplicationError"] = "previous failure", ["status"] = "approved"
        };
        var report = new JsonObject { ["id"] = "R1" };
        var application = new InventoryAuditStockApplication
        {
            AppliedAt = new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc),
            ChangesJson = changesJson
        };

        InventoryAuditStockUpdater.Stamp(task, report, application);

        task["stockAppliedAt"]!.GetValue<string>().Should().Be("2026-01-02T03:04:05.0000000Z");
        report["stockAppliedAt"]!.GetValue<string>().Should().Be("2026-01-02T03:04:05.0000000Z");
        task["stockApplicationError"].Should().BeNull();
        task["status"]!.GetValue<string>().Should().Be("approved");
        report["id"]!.GetValue<string>().Should().Be("R1");
        JsonNode.DeepEquals(task["stockChanges"], JsonNode.Parse(changesJson)).Should().BeTrue();
        JsonNode.DeepEquals(report["stockChanges"], task["stockChanges"]).Should().BeTrue();
    }
}
