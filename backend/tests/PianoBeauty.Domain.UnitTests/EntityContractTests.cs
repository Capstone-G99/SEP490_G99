using FluentAssertions;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Domain.UnitTests;

/// <summary>
/// Sanity / contract tests for the Domain POCO entities.
/// The Domain layer currently exposes only plain data classes (no methods),
/// so these tests assert that the default-state invariants EF Core relies on
/// remain stable across refactors. Once business logic is moved into the
/// entity (per ADR-0003 §3.4 intent), add method-level tests here too.
/// </summary>
public sealed class EntityContractTests
{
    // ---------- Instrument ----------

    [Fact]
    public void Instrument_DefaultsToNullInventoryNumber_ForEfToDetectMissingValue()
    {
        // `null!` lets EF detect a missing required value via the nullable
        // annotation. If a future refactor flips this to `= string.Empty`,
        // the EF unique-index validation in CreateInstrumentCommand will
        // silently accept duplicates, which is what this test guards against.
        var instrument = new Instrument();

        // We accept both null and empty as "not set" for safety. The important
        // property is: a freshly constructed instrument MUST NOT have a value
        // that the application layer would interpret as a real ID.
        instrument.InventoryNumber.Should().BeNull();
    }

    [Fact]
    public void Instrument_PurchasePriceDefaultsToZero()
    {
        var instrument = new Instrument();

        instrument.PurchasePrice.Should().Be(0m);
        instrument.CurrentCostPrice.Should().Be(0m);
    }

    [Fact]
    public void Instrument_NavigationPropertiesAreLazyByDefault()
    {
        var instrument = new Instrument();

        instrument.Batch.Should().BeNull();
        instrument.Warehouse.Should().BeNull();
        instrument.Location.Should().BeNull();
        // Required navs stay null until EF hydrates them; the `null!` initializer
        // is suppressed at compile time and only matters at runtime when EF
        // assigns a value via the Include() chain.
        instrument.InstrumentType.Should().BeNull();
        instrument.Model.Should().BeNull();
    }

    // ---------- User ----------

    [Fact]
    public void User_LockoutStateDefaultsAreZeroAndNull()
    {
        var user = new User();

        user.FailedLoginAttempts.Should().Be(0);
        user.LockedUntil.Should().BeNull();
        user.IsActive.Should().BeFalse(
            "new users must be explicitly activated by an admin before they can log in");
    }

    // ---------- RepairOrder ----------

    [Fact]
    public void RepairOrder_StartAndCompletionDatesAreNullable()
    {
        var order = new RepairOrder();

        order.StartDate.Should().BeNull(
            "start date is set when transitioning PENDING -> IN_PROGRESS");
        order.CompletionDate.Should().BeNull(
            "completion date is set only by POST /api/v1/repair-orders/{id}/complete");
    }
}