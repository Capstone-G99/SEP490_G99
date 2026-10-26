namespace PianoBeauty.Application.Features.Instruments.DTOs;

public class CreateInstrumentDto
{
    public string InventoryNumber { get; set; } = null!;
    public long? BatchId { get; set; }
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public string? SerialNumber { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public int? Year { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
}

public class UpdateInstrumentDto
{
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public string? SerialNumber { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public int? Year { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public string Status { get; set; } = null!;
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
}

public class UpdateInstrumentStatusDto
{
    public string Status { get; set; } = null!;
}

public class UpdateInstrumentNotesDto
{
    public string? Notes { get; set; }
}
