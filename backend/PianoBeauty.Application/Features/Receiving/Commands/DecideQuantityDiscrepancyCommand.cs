using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record DecideQuantityDiscrepancyCommand(long ReportId, DecideQuantityDiscrepancyDto Dto)
    : IRequest<Result<DiscrepancyReportDto>>;

public sealed class DecideQuantityDiscrepancyCommandHandler
    : IRequestHandler<DecideQuantityDiscrepancyCommand, Result<DiscrepancyReportDto>>
{
    private readonly IDiscrepancyReportRepository _reports;
    private readonly IBatchRepository _batches;
    private readonly IReceivingRecordRepository _records;
    private readonly ICurrentUserService _currentUser;
    private readonly IMediator _mediator;

    public DecideQuantityDiscrepancyCommandHandler(
        IDiscrepancyReportRepository reports,
        IBatchRepository batches,
        IReceivingRecordRepository records,
        ICurrentUserService currentUser,
        IMediator mediator)
    {
        _reports = reports;
        _batches = batches;
        _records = records;
        _currentUser = currentUser;
        _mediator = mediator;
    }

    public async Task<Result<DiscrepancyReportDto>> Handle(DecideQuantityDiscrepancyCommand request, CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is null)
            return Result<DiscrepancyReportDto>.Failure("Chưa đăng nhập", 401);
        var report = await _reports.GetByIdAsync(request.ReportId, cancellationToken);
        if (report is null)
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy báo cáo sai lệch", 404);
        if (!string.Equals(report.Status, "PendingManager", StringComparison.OrdinalIgnoreCase))
            return Result<DiscrepancyReportDto>.Failure("Báo cáo sai lệch đã được xử lý", 409);
        var record = report.ReceivingRecord;
        if (record is null)
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy phiếu nhập kho", 404);

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);
        var decision = request.Dto.Decision.Trim();
        var requestSupplement = string.Equals(decision, "RequestSupplement", StringComparison.OrdinalIgnoreCase);
        if (!requestSupplement && !string.Equals(decision, "AcceptActual", StringComparison.OrdinalIgnoreCase))
            return Result<DiscrepancyReportDto>.Failure("Quyết định phải là AcceptActual hoặc RequestSupplement", 400);
        var shortages = comparisons.Where(item => item.Difference < 0).ToList();
        if (requestSupplement && shortages.Count == 0)
            return Result<DiscrepancyReportDto>.Failure("Không có số lượng thiếu để tạo PO bổ sung", 409);

        Result<ReceivingRecordDto>? inspectionResult = null;
        if (record.Instruments.Count > 0)
        {
            inspectionResult = await _mediator.Send(new InspectReceivingRecordCommand(
            record.ReceivingRecordId,
            new InspectReceivingRecordDto
            {
                Result = "Passed",
                Notes = requestSupplement
                    ? "Manager yêu cầu tạo PO bổ sung; số lượng thực tế đã được nhập kho."
                    : "Manager chấp nhận số lượng thực tế.",
                LineResults = record.Instruments.Select(item => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = item.ReceivingInstrumentId,
                    Result = "Passed"
                }).ToList()
            }), cancellationToken);
        }
        else
        {
            record.Status = "Completed";
            await _records.UpdateAsync(record, cancellationToken);
            if (record.Batch is not null)
            {
                record.Batch.Status = "Completed";
                await _batches.UpdateAsync(record.Batch);
            }
        }
        if (inspectionResult is not null && !inspectionResult.IsSuccess)
            return Result<DiscrepancyReportDto>.Failure(inspectionResult.Error ?? "Không thể nhập số lượng thực tế vào kho", inspectionResult.StatusCode);

        Batch? supplementalBatch = null;
        if (requestSupplement)
        {
            var original = report.Batch ?? await _batches.GetByIdWithInstrumentsAsync(report.BatchId);
            if (original is null)
                return Result<DiscrepancyReportDto>.Failure("Không tìm thấy PO gốc", 404);
            var now = DateTime.UtcNow;
            var count = await _batches.CountForDateAsync(DateOnly.FromDateTime(now));
            supplementalBatch = await _batches.AddAsync(new Batch
            {
                BatchCode = $"PO-SUP-{now:yyyyMMdd}-{count + 1:D4}",
                Source = "Supplemental",
                ParentBatchId = original.BatchId,
                SupplierId = original.SupplierId,
                WarehouseId = original.WarehouseId,
                OrderDate = now,
                ExpectedShipDate = original.ExpectedShipDate,
                PaymentMethod = original.PaymentMethod,
                Notes = $"PO bổ sung cho {original.BatchCode}; báo cáo sai lệch #{report.DiscrepancyReportId}",
                TotalQuantity = shortages.Sum(item => -item.Difference),
                Status = "AwaitingDelivery",
                BatchItems = shortages.Select(item =>
                {
                    var source = original.BatchItems.First(batchItem => batchItem.ModelId == item.ModelId);
                    return new BatchItem
                    {
                        Condition = source.Condition,
                        InstrumentTypeId = item.InstrumentTypeId,
                        ModelId = item.ModelId,
                        Quantity = -item.Difference,
                        Year = source.Year,
                        Origin = source.Origin,
                        ProposedPurchasePrice = source.ProposedPurchasePrice
                    };
                }).ToList()
            });
        }

        report.Status = requestSupplement ? "SupplementRequired" : "AcceptedActual";
        report.DecisionNotes = string.IsNullOrWhiteSpace(request.Dto.Notes) ? null : request.Dto.Notes.Trim();
        report.ReviewedBy = _currentUser.UserId.Value;
        report.ReviewedAt = DateTime.UtcNow;
        report.SupplementalBatchId = supplementalBatch?.BatchId;
        report.SupplementalBatch = supplementalBatch;
        await _reports.UpdateAsync(report, cancellationToken);

        return Result<DiscrepancyReportDto>.Success(DiscrepancyReportMapper.ToDto(report, record, comparisons));
    }
}

public sealed class DecideQuantityDiscrepancyCommandValidator : AbstractValidator<DecideQuantityDiscrepancyCommand>
{
    public DecideQuantityDiscrepancyCommandValidator()
    {
        RuleFor(item => item.ReportId).GreaterThan(0);
        RuleFor(item => item.Dto.Decision).NotEmpty();
        RuleFor(item => item.Dto.Notes).MaximumLength(2000);
    }
}
