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
    private readonly IUnitOfWork _uow;

    public DecideQuantityDiscrepancyCommandHandler(
        IDiscrepancyReportRepository reports,
        IBatchRepository batches,
        IReceivingRecordRepository records,
        ICurrentUserService currentUser,
        IMediator mediator,
        IUnitOfWork uow)
    {
        _reports = reports;
        _batches = batches;
        _records = records;
        _currentUser = currentUser;
        _mediator = mediator;
        _uow = uow;
    }

    public async Task<Result<DiscrepancyReportDto>> Handle(
        DecideQuantityDiscrepancyCommand request,
        CancellationToken cancellationToken)
    {
        Result<DiscrepancyReportDto>? result = null;
        await _uow.ExecuteInTransactionAsync(async ct => result = await DecideAsync(request, ct), cancellationToken);
        return result!;
    }

    private async Task<Result<DiscrepancyReportDto>> DecideAsync(
        DecideQuantityDiscrepancyCommand request,
        CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Chưa đăng nhập", 401);
        }

        var report = await _reports.GetByIdAsync(request.ReportId, cancellationToken);
        if (report is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy báo cáo sai lệch", 404);
        }

        if (!string.Equals(report.Status, "PendingManager", StringComparison.OrdinalIgnoreCase))
        {
            return Result<DiscrepancyReportDto>.Failure("Báo cáo sai lệch đã được xử lý", 409);
        }

        var record = await _records.GetByIdWithDetailsAsync(report.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy phiếu nhập kho", 404);
        }

        var original = await _batches.GetByIdWithInstrumentsAsync(report.BatchId);
        if (original is null)
        {
            return Result<DiscrepancyReportDto>.Failure("Không tìm thấy PO gốc", 404);
        }

        record.Batch = original;

        Batch? parentBatch = null;
        if (original.ParentBatchId.HasValue)
        {
            parentBatch = await _batches.GetByIdWithInstrumentsAsync(original.ParentBatchId.Value);
        }

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record, parentBatch);
        var decision = request.Dto.Decision.Trim();
        var requestSupplement = string.Equals(decision, "RequestSupplement", StringComparison.OrdinalIgnoreCase);
        if (!requestSupplement && !string.Equals(decision, "AcceptActual", StringComparison.OrdinalIgnoreCase))
        {
            return Result<DiscrepancyReportDto>.Failure("Quyết định phải là AcceptActual hoặc RequestSupplement", 400);
        }

        var shortages = comparisons.Where(item => item.Difference < 0).ToList();
        if (requestSupplement && shortages.Count == 0)
        {
            return Result<DiscrepancyReportDto>.Failure("Không có số lượng thiếu để tạo PO bổ sung", 409);
        }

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
                    SkipBatchCompletion = true,
                    LineResults = record.Instruments
                        .Select(item => new ReceivingLineInspectionItemDto
                    {
                        ReceivingInstrumentId = item.ReceivingInstrumentId,
                        Result = "Passed"
                    })
                        .ToList()
                }), cancellationToken);
        }

        if (inspectionResult is not null && !inspectionResult.IsSuccess)
        {
            return Result<DiscrepancyReportDto>.Failure(inspectionResult.Error ?? "Không thể nhập số lượng thực tế vào kho", inspectionResult.StatusCode);
        }

        // Cập nhật tồn kho cho linh kiện thực nhận (nếu có)
        var sparePartComparisons = inspectionResult == null
            ? comparisons
                .Where(c => c.IsSparePart && c.SparePartId.HasValue && c.ActualQuantity > 0)
                .ToList()
            : [];
        foreach (var spComp in sparePartComparisons)
        {
            var sparePart = await _uow.SpareParts.GetByIdAsync(spComp.SparePartId!.Value, cancellationToken);
            if (sparePart != null)
            {
                sparePart.StockQuantity += spComp.ActualQuantity;
                var entryLocationId = record.QuantityEntries
                    .Where(qe => qe.BatchItemId == spComp.BatchItemId && qe.LocationId.HasValue)
                    .OrderByDescending(qe => qe.CreatedAt)
                    .Select(qe => qe.LocationId)
                    .FirstOrDefault();

                if (!entryLocationId.HasValue)
                {
                    entryLocationId = record.QuantityEntries
                        .Where(qe => qe.LocationId.HasValue)
                        .OrderByDescending(qe => qe.CreatedAt)
                        .Select(qe => qe.LocationId)
                        .FirstOrDefault();
                }

                if (entryLocationId.HasValue)
                {
                    sparePart.LocationId = entryLocationId.Value;
                }

                sparePart.UpdatedAt = DateTime.UtcNow;
                await _uow.SpareParts.UpdateAsync(sparePart, cancellationToken);
            }
        }

        if (sparePartComparisons.Count > 0)
        {
            await _uow.RecordSparePartLotsAsync(record, cancellationToken);
        }

        Batch? supplementalBatch = null;
        if (requestSupplement)
        {
            var now = DateTime.UtcNow;
            var count = await _batches.CountForDateAsync(DateOnly.FromDateTime(now));
            supplementalBatch = await _batches.AddAsync(new Batch
            {
                BatchCode = $"PO-SUP-{now:yyyyMMdd}-{count + 1:D4}",
                Source = "Supplemental",
                ParentBatchId = original.BatchId,
                SupplierId = original.SupplierId,
                OrderDate = now,
                ExpectedShipDate = original.ExpectedShipDate,
                PaymentMethod = original.PaymentMethod,
                Notes = $"PO bổ sung cho {original.BatchCode}; báo cáo sai lệch #{report.DiscrepancyReportId}",
                TotalQuantity = shortages.Sum(item => -item.Difference),
                Status = "PendingSend",
                BatchItems = shortages
                    .Select(item =>
                {
                    BatchItem? source = null;
                    if (item.BatchItemId.HasValue)
                    {
                        source = original.BatchItems.FirstOrDefault(bi => bi.BatchItemId == item.BatchItemId.Value);
                    }

                    if (source is null && (item.IsSparePart || item.SparePartId.HasValue))
                    {
                        if (item.SparePartId.HasValue)
                        {
                            source = original.BatchItems.FirstOrDefault(bi => bi.SparePartId == item.SparePartId.Value);
                        }
                        if (source is null && !string.IsNullOrWhiteSpace(item.InstrumentName))
                        {
                            source = original.BatchItems.FirstOrDefault(bi => bi.IsSparePart && string.Equals(bi.InstrumentName, item.InstrumentName, StringComparison.OrdinalIgnoreCase));
                        }
                    }

                    if (source is null && !item.IsSparePart && !item.SparePartId.HasValue)
                    {
                        source = original.BatchItems.FirstOrDefault(bi =>
                            !bi.IsSparePart && bi.SparePartId == null &&
                            bi.InstrumentTypeId == item.InstrumentTypeId &&
                            bi.ModelId == item.ModelId &&
                            (string.IsNullOrWhiteSpace(item.InstrumentName) || string.Equals(bi.InstrumentName, item.InstrumentName, StringComparison.OrdinalIgnoreCase)));

                        if (source is null)
                        {
                            source = original.BatchItems.FirstOrDefault(bi =>
                                !bi.IsSparePart && bi.SparePartId == null &&
                                bi.InstrumentTypeId == item.InstrumentTypeId && bi.ModelId == item.ModelId);
                        }
                    }

                    var isSpare = item.IsSparePart || (source?.IsSparePart ?? false) || item.SparePartId.HasValue || source?.SparePartId != null;

                    return new BatchItem
                    {
                        Condition = source?.Condition ?? (isSpare ? "New" : "Normal"),
                        InstrumentTypeId = isSpare ? 1 : (source?.InstrumentTypeId > 0 ? source.InstrumentTypeId : (item.InstrumentTypeId > 0 ? item.InstrumentTypeId : 1)),
                        ModelId = isSpare ? 1 : (source?.ModelId > 0 ? source.ModelId : (item.ModelId > 0 ? item.ModelId : 1)),
                        InstrumentName = item.InstrumentName ?? source?.InstrumentName,
                        Quantity = -item.Difference,
                        Year = source?.Year,
                        Origin = source?.Origin,
                        ProposedPurchasePrice = source?.ProposedPurchasePrice ?? 0,
                        IsSparePart = isSpare,
                        SparePartId = item.SparePartId ?? source?.SparePartId
                    };
                })
                    .ToList()
            });

            // Cập nhật trạng thái phiếu nhập và đơn PO hiện tại thành WaitingSupplemental
            record.Status = "WaitingSupplemental";
            await _records.UpdateAsync(record, cancellationToken);

            original.Status = "WaitingSupplemental";
            await _batches.UpdateAsync(original);

            // Lan truyền ngược lên toàn bộ chuỗi tổ tiên (cha, ông...) để đảm bảo không bị Completed nhầm
            var currentParentId = original.ParentBatchId;
            while (currentParentId.HasValue)
            {
                var ancestor = await _batches.GetByIdAsync(currentParentId.Value);
                if (ancestor != null)
                {
                    if (ancestor.Status != "WaitingSupplemental")
                    {
                        ancestor.Status = "WaitingSupplemental";
                        await _batches.UpdateAsync(ancestor);
                    }
                    var ancestorRecords = await _records.GetByBatchIdAsync(ancestor.BatchId);
                    foreach (var ar in ancestorRecords.Where(r => r.Status == "Completed" || r.Status == "PendingSupplementalPO"))
                    {
                        ar.Status = "WaitingSupplemental";
                        ar.UpdatedAt = DateTime.UtcNow;
                        await _records.UpdateAsync(ar, cancellationToken);
                    }
                    currentParentId = ancestor.ParentBatchId;
                }
                else
                {
                    break;
                }
            }
        }
        else
        {
            record.Status = "Completed";
            await _records.UpdateAsync(record, cancellationToken);

            original.Status = "Completed";
            await _batches.UpdateAsync(original);

            if (original.ParentBatchId.HasValue)
            {
                await PurchaseOrderReceivingStatus.CheckAndCompleteParentBatchAsync(_uow, original.ParentBatchId.Value);
            }
        }

        report.Status = requestSupplement ? "SupplementRequired" : "AcceptedActual";
        report.DecisionNotes = string.IsNullOrWhiteSpace(request.Dto.Notes) ? null : request.Dto.Notes.Trim();
        report.ReviewedBy = _currentUser.UserId.Value;
        report.ReviewedAt = DateTime.UtcNow;
        report.SupplementalBatchId = supplementalBatch?.BatchId;
        report.SupplementalBatch = supplementalBatch;
        await _reports.UpdateAsync(report, cancellationToken);

        await _uow.SaveChangesAsync(cancellationToken);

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
