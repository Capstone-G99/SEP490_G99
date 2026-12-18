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
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (!string.IsNullOrWhiteSpace(record.InvoiceNo))
        {
            return Result<ReceivingRecordDto>.Failure(
                        "Hãy chốt phiếu nhập từ luồng Invoice.", 409);
        }

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);
        if (comparisons.Any(item => item.BatchItemId.HasValue && item.Difference < 0))
        {
            return Result<ReceivingRecordDto>.Failure(
                        "Chỉ có thể hoàn tất nhập kho khi mọi sản phẩm trong PO đạt đủ hoặc vượt số lượng", 409);
        }

        if (record.Instruments.Count == 0)
        {
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập chưa có sản phẩm thực nhận", 400);
        }

        if (record.Instruments.Any(line => !line.LocationId.HasValue))
        {
            return Result<ReceivingRecordDto>.Failure("Hãy chọn ô lưu kho cho từng nhạc cụ trước khi hoàn tất.", 409);
        }

        return await _sender.Send(new InspectReceivingRecordCommand(
            request.ReceivingRecordId,
            new InspectReceivingRecordDto
            {
                Result = "Passed",
                Notes = "Đã xác nhận số lượng thực nhận và hoàn tất nhập kho.",
                LineResults = record.Instruments
                    .Select(line => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = line.ReceivingInstrumentId,
                    Result = "Passed"
                })
                    .ToList()
            }), cancellationToken);
    }
}
