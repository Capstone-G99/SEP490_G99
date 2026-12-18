using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record CreateQuantityDiscrepancyCommand(long ReceivingRecordId, string Notes)
    : IRequest<Result<DiscrepancyReportDto>>;

public sealed class CreateQuantityDiscrepancyCommandHandler
    : IRequestHandler<CreateQuantityDiscrepancyCommand, Result<DiscrepancyReportDto>>
{
    private readonly IReceivingRecordRepository _records;
    private readonly IDiscrepancyReportRepository _reports;
    private readonly ICurrentUserService _currentUser;

    public CreateQuantityDiscrepancyCommandHandler(
        IReceivingRecordRepository records,
        IDiscrepancyReportRepository reports,
        ICurrentUserService currentUser)
    {
        _records = records;
        _reports = reports;
        _currentUser = currentUser;
    }

    public async Task<Result<DiscrepancyReportDto>> Handle(
        CreateQuantityDiscrepancyCommand request,
        CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Chưa đăng nhập", 401);
        }

        var record = await _records.GetByIdWithDetailsAsync(request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy phiếu nhập kho", 404);
        }

        if (!record.BatchId.HasValue)
        {
            return Result<DiscrepancyReportDto>.Failure("Phiếu nhập không liên kết với PO", 409);
        }

        if (!string.Equals(record.Status, "Inspecting", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(record.Status, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            return Result<DiscrepancyReportDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);
        }

        if (await _reports.GetPendingByReceivingRecordIdAsync(record.ReceivingRecordId, cancellationToken) is not null)
        {
            return Result<DiscrepancyReportDto>.Failure("Phiếu nhập đã có báo cáo sai lệch đang chờ duyệt", 409);
        }

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);
        var hasShortage = comparisons.Any(item => item.BatchItemId.HasValue && item.Difference < 0);

        if (!hasShortage)
        {
            return Result<DiscrepancyReportDto>.Failure("Chỉ có thể gửi báo cáo sai lệch khi phiếu nhập bị thiếu sản phẩm trong PO", 400);
        }

        var now = DateTime.UtcNow;
        var report = await _reports.AddAsync(new DiscrepancyReport
        {
            BatchId = record.BatchId.Value,
            ReceivingRecordId = record.ReceivingRecordId,
            CreatedBy = _currentUser.UserId.Value,
            Notes = request.Notes.Trim(),
            Status = "PendingManager",
            CreatedAt = now,
            UpdatedAt = now
        }, cancellationToken);
        record.Status = "AwaitingManager";
        await _records.UpdateAsync(record, cancellationToken);

        return Result<DiscrepancyReportDto>.Success(DiscrepancyReportMapper.ToDto(report, record, comparisons), 201);
    }
}

public sealed class CreateQuantityDiscrepancyCommandValidator : AbstractValidator<CreateQuantityDiscrepancyCommand>
{
    public CreateQuantityDiscrepancyCommandValidator()
    {
        RuleFor(item => item.ReceivingRecordId).GreaterThan(0);
        RuleFor(item => item.Notes).NotEmpty().MaximumLength(2000);
    }
}

internal static class DiscrepancyReportMapper
{
    public static DiscrepancyReportDto ToDto(
        DiscrepancyReport report,
        ReceivingRecord? record = null,
        IReadOnlyList<ReceivingQuantityComparisonDto>? comparisons = null)
    {
        return new()
        {
            DiscrepancyReportId = report.DiscrepancyReportId,
            BatchId = report.BatchId,
            BatchCode = report.Batch?.BatchCode ?? record?.Batch?.BatchCode,
            ReceivingRecordId = report.ReceivingRecordId,
            ReceivingCode = report.ReceivingRecord?.ReceivingCode ?? record?.ReceivingCode,
            Notes = report.Notes,
            Status = report.Status,
            DecisionNotes = report.DecisionNotes,
            CreatedBy = report.CreatedBy,
            CreatedByUsername = report.CreatedByUser?.Username,
            ReviewedBy = report.ReviewedBy,
            ReviewedByUsername = report.ReviewedByUser?.Username,
            ReviewedAt = report.ReviewedAt,
            SupplementalBatchId = report.SupplementalBatchId,
            SupplementalBatchCode = report.SupplementalBatch?.BatchCode,
            CreatedAt = report.CreatedAt,
            QuantityComparisons = comparisons ?? (report.ReceivingRecord is null
            ? []
            : GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(report.ReceivingRecord))
        };
    }
}
