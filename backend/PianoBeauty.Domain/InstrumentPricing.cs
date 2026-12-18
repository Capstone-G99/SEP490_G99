namespace PianoBeauty.Domain;

public static class InstrumentPricing
{
    // Older records store the repaired status in Condition; they belong to used instruments.
    public static string ConditionKey(string? condition)
    {
        return InventoryLifecycle.NormalizeCondition(condition) is "Repaired"
        ? "Used" : InventoryLifecycle.NormalizeCondition(condition);
    }
}
