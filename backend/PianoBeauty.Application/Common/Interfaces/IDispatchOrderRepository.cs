using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IDispatchOrderRepository
{
    Task<Result<DispatchOrderResponseDto>> ConfirmRefundItemsAsync(
        long id,
        ConfirmDispatchRefundDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> GetAllAsync(DispatchOrderActorDto actor, CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> UpdateAsync(
        long id,
        UpdateDispatchOrderDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> ExportInvoiceAsync(
        long id,
        bool includeSellerDetails,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> StoreOnSiteFailureAsync(
        long id,
        StoreOnSiteFailureDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> GetReturnTasksAsync(long id, DispatchOrderActorDto actor, CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> ConfirmReturnArrivalAsync(
        long id,
        ConfirmDispatchReturnArrivalDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> AssignReturnedRepairAsync(
        long id,
        AssignDispatchReturnDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> StoreReturnedRepairAsync(
        long id,
        StoreDispatchReturnDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> CreateWarrantyAsync(
        long id,
        CreateDispatchWarrantyDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
    Task<Result<DispatchOrderResponseDto>> ReportWarrantyAsync(
        long id,
        string requestId,
        ReportDispatchWarrantyDto input,
        DispatchOrderActorDto actor,
        CancellationToken ct);
}
