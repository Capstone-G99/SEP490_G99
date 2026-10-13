using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record ConfirmReceivingQuantityCommand(long ReceivingRecordId)
    : IRequest<Result<ReceivingRecordDto>>;

public sealed class ConfirmReceivingQuantityCommandHandler
    : IRequestHandler<ConfirmReceivingQuantityCommand, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _records;
    private readonly ISender _sender;

    public ConfirmReceivingQuantityCommandHandler(IReceivingRecordRepository records, ISender sender)
    {
        _records = records;
        _sender = sender;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        ConfirmReceivingQuantityCommand request,
        CancellationToken cancellationToken)
    {
        var record = await _records.GetByIdWithDetailsAsync(request.ReceivingRecordId, cancellationToken);
        if (record is null)
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);

        var repairValidation = UsedRepairAssessmentGuard.Validate(record, reportingDiscrepancy: false);
        if (repairValidation is not null)
            return Result<ReceivingRecordDto>.Failure(repairValidation, 409);

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);
        if (comparisons.Count == 0 || comparisons.Any(item => item.Difference != 0))
            return Result<ReceivingRecordDto>.Failure(
                "Chỉ có thể xác nhận đủ khi tổng thực nhận của mọi sản phẩm khớp số lượng PO", 409);

        if (record.Instruments.Count == 0)
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập chưa có sản phẩm thực nhận", 400);

        return await _sender.Send(new InspectReceivingRecordCommand(
            request.ReceivingRecordId,
            new InspectReceivingRecordDto
            {
                Result = "Passed",
                Notes = "Tổng số lượng thực nhận theo các container đã khớp PO.",
                LineResults = record.Instruments.Select(line => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = line.ReceivingInstrumentId,
                    Result = "Passed"
                }).ToList()
            }), cancellationToken);
    }
}
