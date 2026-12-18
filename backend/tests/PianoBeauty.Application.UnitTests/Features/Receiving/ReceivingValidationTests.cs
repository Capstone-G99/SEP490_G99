using PianoBeauty.Application.Features.Receiving.Commands;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class ReceivingValidationTests
{
    [Theory]
    [InlineData(1000, 0, null)] // UT-REC-009
    [InlineData(0, 1, null)] // UT-REC-011
    [InlineData(1001, 0, "Dto.Notes")] // UT-REC-010
    [InlineData(0, 2, "Dto.ReceivedDate")] // UT-REC-012
    public void ReceivingHeader_ValidatesNotesAndDate(int length, int days, string? error)
    {
        var command = new CreateReceivingRecordCommand(new()
        {
            Notes = new string('N', length),
            ReceivedDate = DateTime.UtcNow.AddDays(days)
        });
        var validation = new CreateReceivingRecordCommandValidator().Validate(command);
        validation.Errors
            .Select(e => e.PropertyName)
            .Should()
            .Equal(error == null ? Array.Empty<string>() : [error]);
    }

    [Fact] // UT-REC-008
    public void ReceivingHeader_IdentifiesBothInvalidForeignKeys()
    {
        var validation = new CreateReceivingRecordCommandValidator().Validate(
            new CreateReceivingRecordCommand(new()
            {
                SupplierId = 0,
                BatchId = -1
            }));
        validation.Errors
            .Select(e => e.PropertyName)
            .Should()
            .BeEquivalentTo("Dto.SupplierId", "Dto.BatchId");
    }

    [Theory]
    [InlineData(1, "C", 0, "Dto.Quantity")] // UT-REC-022
    [InlineData(1, "C", 10000, null)] // UT-REC-023 (validator)
    [InlineData(1, "C", 10001, "Dto.Quantity")] // UT-REC-024
    public void ContainerQuantityChecks(
        int id,
        string container,
        int quantity,
        string? error)
    {
        var command = new AddReceivingQuantityEntryCommand(id, new()
        {
            BatchItemId = 100,
            ContainerName = container,
            Quantity = quantity
        });
        var validation = new AddReceivingQuantityEntryCommandValidator().Validate(command);
        validation.Errors
            .Select(e => e.PropertyName)
            .Should()
            .Equal(error == null ? Array.Empty<string>() : [error]);
    }

    [Theory]
    [InlineData(1, "Passed", 2000, 0, false, null)] // UT-INSP-022
    [InlineData(1, "Passed", 2001, 0, false, "Dto.DiscrepancySummary")] // UT-INSP-023
    [InlineData(1, "Passed", 0, 1000, false, null)] // UT-INSP-024
    [InlineData(1, "Passed", 0, 1001, false, "Dto.Notes")] // UT-INSP-025
    [InlineData(1, "Unknown", 0, 0, false, "Dto.Result")] // UT-INSP-026
    [InlineData(1, "Passed", 0, 0, true, "Dto.LineResults")] // UT-INSP-027
    [InlineData(0, "Passed", 0, 0, false, "ReceivingRecordId")] // UT-INSP-028
    public void Inspection_ValidatesHeaderAndVerdictList(
        int id,
        string verdict,
        int summaryLength,
        int notesLength,
        bool nullList,
        string? error)
    {
        var command = new InspectReceivingRecordCommand(id, new()
        {
            Result = verdict,
            Notes = new string('N', notesLength),
            DiscrepancySummary = new string('S', summaryLength),
            LineResults = nullList ? null! : [new() { ReceivingInstrumentId = 11, Result = "Passed" }]
        });
        var validation = new InspectReceivingRecordCommandValidator().Validate(command);
        validation.Errors
            .Select(e => e.PropertyName)
            .Should()
            .Equal(error == null ? Array.Empty<string>() : [error]);
    }

    [Theory]
    [InlineData(11, 0, 0, "Dto.DiscrepancyReason")] // UT-REC-085, UT-INSP-069
    [InlineData(11, 501, 0, "Dto.DiscrepancyReason")] // UT-REC-086, UT-INSP-070
    [InlineData(11, 500, 0, null)] // UT-INSP-071
    [InlineData(11, 1, 1001, "Dto.Notes")] // UT-INSP-072
    [InlineData(0, 1, 0, "Dto.ReceivingInstrumentId")] // UT-INSP-073
    public void LineDiscrepancy_ValidatesIdReasonAndNotes(
        long id,
        int reasonLength,
        int notesLength,
        string? error)
    {
        var command = new ReportReceivingDiscrepancyCommand(1, new()
        {
            ReceivingInstrumentId = id,
            DiscrepancyReason = new string('R', reasonLength),
            Notes = new string('N', notesLength)
        });
        var validation = new ReportReceivingDiscrepancyCommandValidator().Validate(command);
        validation.Errors
            .Select(e => e.PropertyName)
            .Should()
            .Equal(error == null ? Array.Empty<string>() : [error]);
    }
}
