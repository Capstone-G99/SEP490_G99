using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record DeleteReceivingQuantityEntryCommand(
    long ReceivingRecordId,
    long EntryId) : IRequest<Result<ReceivingRecordDto>>;

public sealed class DeleteReceivingQuantityEntryCommandHandler
    : IRequestHandler<DeleteReceivingQuantityEntryCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public DeleteReceivingQuantityEntryCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        DeleteReceivingQuantityEntryCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (record.Status is not ("Draft" or "Inspecting"))
        {
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);
        }

        var entry = record.QuantityEntries.FirstOrDefault(e => e.ReceivingQuantityEntryId == request.EntryId);
        if (entry is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy đợt thực nhận", 404);
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var pendingInstruments = record.Instruments
                .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                            i.ModelId == entry.ModelId &&
                            i.InspectionResult == "Pending")
                .Take(entry.Quantity)
                .ToList();

            if (pendingInstruments.Count > 0)
            {
                await _uow.ReceivingInstruments.RemoveRangeAsync(pendingInstruments, ct);
            }

            await _uow.ReceivingQuantityEntries.RemoveAsync(entry, ct);
            await PurchaseOrderReceivingStatus.SynchronizeAsync(
                _uow,
                record,
                entry.BatchItemId.HasValue ? -entry.Quantity : 0);
        }, cancellationToken);

        var hydrated = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        return Result<ReceivingRecordDto>.Success(
            PianoBeauty.Application.Features.Receiving.Queries.GetReceivingRecordByIdQueryHandler.MapToDto(hydrated!, null), 200);
    }
}
