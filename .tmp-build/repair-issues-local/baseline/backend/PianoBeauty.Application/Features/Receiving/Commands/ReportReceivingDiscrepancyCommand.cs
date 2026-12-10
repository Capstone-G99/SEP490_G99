using System;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Flags a single <c>ReceivingInstrument</c> line with a discrepancy reason
/// before the parent record is finalised (FE6.1 / UC-60). The record must still
/// be in <c>Draft</c> status — once inspected/completed, lines are immutable.
/// </summary>
public record ReportReceivingDiscrepancyCommand(
    long ReceivingRecordId,
    ReportReceivingDiscrepancyDto Dto) : IRequest<Result<ReceivingInstrumentDto>>;

public class ReportReceivingDiscrepancyCommandHandler
    : IRequestHandler<ReportReceivingDiscrepancyCommand, Result<ReceivingInstrumentDto>>
{
    private readonly IReceivingRecordRepository _receivingRecords;
    private readonly IReceivingInstrumentRepository _receivingInstruments;

    public ReportReceivingDiscrepancyCommandHandler(
        IReceivingRecordRepository receivingRecords,
        IReceivingInstrumentRepository receivingInstruments)
    {
        _receivingRecords = receivingRecords;
        _receivingInstruments = receivingInstruments;
    }

    /// <summary>
    /// Thực hiện báo cáo sai lệch trên 1 dòng nhạc cụ theo UC-60 trong specs/features.md.
    ///   - Rule: Phiếu nhập phải tồn tại → 404 nếu thiếu.
    ///   - Rule: Phiếu còn ở trạng thái <c>Draft</c> → 409 nếu đã inspect/complete/cancelled.
    ///   - Rule: Dòng phải thuộc đúng phiếu → 404 nếu sai id.
    ///   - Side-effect: cập nhật <c>InspectionResult = "Failed"</c>,
    ///     ghi <c>DiscrepancyReason</c>; phiếu vẫn <c>Draft</c> cho tới khi gọi
    ///     <c>InspectReceivingRecordCommand</c> để tổng hợp kết quả cuối.
    /// Trả 200 với DTO dòng đã cập nhật.
    /// </summary>
    public async Task<Result<ReceivingInstrumentDto>> Handle(
        ReportReceivingDiscrepancyCommand request,
        CancellationToken cancellationToken = default)
    {
        var record = await _receivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingInstrumentDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (!string.Equals(record.Status, "Draft", StringComparison.Ordinal))
        {
            return Result<ReceivingInstrumentDto>.Failure(
                "Phiếu nhập đã hoàn tất kiểm tra, không thể báo cáo sai lệch", 409);
        }

        var line = await _receivingInstruments.GetByIdAsync(
            request.Dto.ReceivingInstrumentId, cancellationToken);
        if (line is null || line.ReceivingRecordId != request.ReceivingRecordId)
        {
            return Result<ReceivingInstrumentDto>.Failure(
                "Không tìm thấy dòng nhạc cụ trong phiếu nhập này", 404);
        }

        line.InspectionResult = "Failed";
        line.DiscrepancyReason = request.Dto.DiscrepancyReason.Trim();
        if (!string.IsNullOrWhiteSpace(request.Dto.Notes))
        {
            line.Notes = string.IsNullOrWhiteSpace(line.Notes)
                ? request.Dto.Notes.Trim()
                : $"{line.Notes} | {request.Dto.Notes.Trim()}";
        }

        await _receivingInstruments.UpdateAsync(line, cancellationToken);

        return Result<ReceivingInstrumentDto>.Success(new ReceivingInstrumentDto
        {
            ReceivingInstrumentId = line.ReceivingInstrumentId,
            ReceivingRecordId = line.ReceivingRecordId,
            InstrumentTypeId = line.InstrumentTypeId,
            ModelId = line.ModelId,
            SerialNumber = line.SerialNumber,
            Color = line.Color,
            Size = line.Size,
            Condition = line.Condition,
            PurchasePrice = line.PurchasePrice,
            CurrentCostPrice = line.CurrentCostPrice,
            InspectionResult = line.InspectionResult,
            DiscrepancyReason = line.DiscrepancyReason,
            Notes = line.Notes,
            MaterialisedInstrumentId = line.MaterialisedInstrumentId,
            CreatedAt = line.CreatedAt,
            UpdatedAt = line.UpdatedAt
        }, 200);
    }
}

public class ReportReceivingDiscrepancyCommandValidator
    : AbstractValidator<ReportReceivingDiscrepancyCommand>
{
    public ReportReceivingDiscrepancyCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId)
            .GreaterThan(0).WithMessage("ID phiếu nhập không hợp lệ");

        RuleFor(x => x.Dto.ReceivingInstrumentId)
            .GreaterThan(0).WithMessage("ID dòng nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.DiscrepancyReason)
            .NotEmpty().WithMessage("Lý do sai lệch không được để trống")
            .MaximumLength(500).WithMessage("Lý do sai lệch không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
