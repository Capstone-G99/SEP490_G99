using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class DispatchOrderRepository(PianoBeautyDbContext db, ICurrentUserService currentUser) : IDispatchOrderRepository
{
    public Task<Result<DispatchOrderResponseDto>> ConfirmRefundItemsAsync(
        long id,
        ConfirmDispatchRefundDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.ConfirmRefundItems(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> GetAllAsync(DispatchOrderActorDto actor, CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.GetAll(ct));
    }

    public Task<Result<DispatchOrderResponseDto>> UpdateAsync(
        long id,
        UpdateDispatchOrderDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.Update(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> ExportInvoiceAsync(
        long id,
        bool includeSellerDetails,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.ExportInvoice(id, ct, includeSellerDetails), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> StoreOnSiteFailureAsync(
        long id,
        StoreOnSiteFailureDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.StoreOnSiteFailure(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> GetReturnTasksAsync(long id, DispatchOrderActorDto actor, CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.GetReturnTasks(id, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> ConfirmReturnArrivalAsync(
        long id,
        ConfirmDispatchReturnArrivalDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.ConfirmReturnArrival(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> AssignReturnedRepairAsync(
        long id,
        AssignDispatchReturnDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.AssignReturnedRepair(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> StoreReturnedRepairAsync(
        long id,
        StoreDispatchReturnDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.StoreReturnedRepair(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> CreateWarrantyAsync(
        long id,
        CreateDispatchWarrantyDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.CreateWarranty(id, input, ct), id, ct);
    }

    public Task<Result<DispatchOrderResponseDto>> ReportWarrantyAsync(
        long id,
        string requestId,
        ReportDispatchWarrantyDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct)
    {
        return ExecuteAsync(actor, operations => operations.ReportWarranty(id, requestId, input, ct), id, ct);
    }

    private async Task<Result<DispatchOrderResponseDto>> ExecuteAsync(
        DispatchOrderActorDto actor,
        Func<DispatchOrderOperations, Task<Result<DispatchOrderResponseDto>>> action,
        long? dispatchId = null,
            CancellationToken ct = default)
    {
        var operations = new DispatchOrderOperations(db, currentUser, actor);
        if (dispatchId.HasValue && actor.Roles.Any(role => role is "SALE_STAFF" or "SALE")
            && !await operations.SaleOwnsDispatch(dispatchId.Value, ct))
        {
            return Result<DispatchOrderResponseDto>.Failure("KhÃ´ng cÃ³ quyá»n truy cáº­p Ä‘Æ¡n hÃ ng nÃ y.", 403);
        }

        return await action(operations);
    }
}
