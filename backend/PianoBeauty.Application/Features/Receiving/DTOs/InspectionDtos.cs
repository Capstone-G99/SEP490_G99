using System;
using System.Collections.Generic;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

/// <summary>Per-line inspection verdict inside <c>InspectReceivingRecordDto</c> (UC-59).</summary>
public class ReceivingLineInspectionItemDto
{
    public long ReceivingInstrumentId { get; set; }
    public string Result { get; set; } = null!;
    public string? DiscrepancyReason { get; set; }
}

/// <summary>Payload to finalise inspection of a receiving record (UC-59).
/// Each line gets a verdict <c>Passed</c> or <c>Failed</c>; if any line fails,
/// the record resolves to <c>Discrepancy</c>; otherwise it resolves to <c>Completed</c>.</summary>
public class InspectReceivingRecordDto
{
    public string Result { get; set; } = null!;
    public string? DiscrepancySummary { get; set; }
    public string? Notes { get; set; }
    public bool SkipBatchCompletion { get; set; } = false;

    /// <summary>
    /// Cờ của luồng xếp kho đã dừng. Yêu cầu có giá trị true được trả về 409.
    /// </summary>
    public bool SkipMaterialisation { get; set; } = false;

    public IReadOnlyList<ReceivingLineInspectionItemDto> LineResults { get; set; }
        = Array.Empty<ReceivingLineInspectionItemDto>();
}

/// <summary>Payload to report a discrepancy on a single line before finalising
/// the whole record (UC-60). Use when only one or a few lines are flagged.</summary>
public class ReportReceivingDiscrepancyDto
{
    public long ReceivingInstrumentId { get; set; }
    public string DiscrepancyReason { get; set; } = null!;
    public string? Notes { get; set; }
}
