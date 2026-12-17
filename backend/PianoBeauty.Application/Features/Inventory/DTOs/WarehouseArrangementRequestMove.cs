namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed record WarehouseArrangementRequestMove(long InstrumentId, long FromLocationId, long ToLocationId);
