namespace PianoBeauty.Application.Common.Models;

public sealed record RepairCostCalculation(
    long InstrumentId,
    long? RepairOrderId,
    decimal PurchasePrice,
    decimal? RepairOrderPartsCost,
    decimal TotalRepairPartsCost,
    decimal CurrentCostPrice);
