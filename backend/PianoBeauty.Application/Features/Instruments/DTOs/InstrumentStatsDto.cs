namespace PianoBeauty.Application.Features.Instruments.DTOs;

public class InstrumentStatsDto
{
    public int Total { get; set; }
    public int Used { get; set; }
    public int New { get; set; }
    public int Unrepairable { get; set; }
    public int Available { get; set; }
    public int OutForRepair { get; set; }
    public int Reserved { get; set; }
    public int Damaged { get; set; }
    public int Lost { get; set; }
    public IReadOnlyList<string> Statuses { get; set; } = Array.Empty<string>();
}

