using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record UpdateSalesContractStatusCommand(
    string Id,
    string Status,
    string? ShortageNotes,
    decimal? TotalAmount,
        int? TotalUnits) : IRequest<Result<SalesContractDto>>;

public sealed class UpdateSalesContractStatusHandler(IInboundDocumentRepository documents)
    : IRequestHandler<UpdateSalesContractStatusCommand, Result<SalesContractDto>>
{
    /// <summary>Synchronize the commercial contract and apply any supplied positive totals.</summary>
    public async Task<Result<SalesContractDto>> Handle(UpdateSalesContractStatusCommand request, CancellationToken ct)
    {
        var contract = await documents.FindContractAsync(request.Id, ct);
        if (contract == null)
        {
            return Result<SalesContractDto>.Failure("Không tìm thấy hợp đồng", 404);
        }

        contract.Status = request.Status;
        if (!string.IsNullOrEmpty(request.ShortageNotes))
        {
            contract.ShortageNotes = request.ShortageNotes;
        }
        if (request.TotalAmount.HasValue && request.TotalAmount.Value > 0)
        {
            contract.TotalAmount = request.TotalAmount.Value;
        }
        if (request.TotalUnits.HasValue && request.TotalUnits.Value > 0)
        {
            contract.TotalUnits = request.TotalUnits.Value;
        }
        contract.UpdatedAt = DateTime.UtcNow;

        await documents.SaveAsync(ct);
        return Result<SalesContractDto>.Success(contract.Adapt<SalesContractDto>());
    }
}
