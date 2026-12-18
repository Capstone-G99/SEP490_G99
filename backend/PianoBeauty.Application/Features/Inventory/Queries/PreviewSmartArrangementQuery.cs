using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Services;

namespace PianoBeauty.Application.Features.Inventory.Queries;

/// <summary>Requests a read-only UC-16B smart arrangement preview.</summary>
public sealed record PreviewSmartArrangementQuery : IRequest<Result<SmartArrangementPreviewDto>>;

public sealed class PreviewSmartArrangementQueryHandler
    : IRequestHandler<PreviewSmartArrangementQuery, Result<SmartArrangementPreviewDto>>
{
    private readonly IUnitOfWork _uow;

    public PreviewSmartArrangementQueryHandler(IUnitOfWork uow)
    {
        _uow = uow;
    }

    /// <summary>
    /// Reads active instrument cells and placed instruments, then builds a
    /// deterministic proposal without updating locations or movement history.
    /// </summary>
    public async Task<Result<SmartArrangementPreviewDto>> Handle(
        PreviewSmartArrangementQuery request,
        CancellationToken cancellationToken)
    {
        var locations = await _uow.WarehouseLocations.GetAllAsync();
        var instruments = await _uow.Instruments.GetAllAsync();
        var holds = await _uow.WarehouseLocations.GetInstrumentHoldsAsync(cancellationToken);
        return Result<SmartArrangementPreviewDto>.Success(
            SmartWarehouseArrangementPlanner.Build(locations
                .Where(location => holds?.ContainsKey(location.LocationId) != true)
                .ToList(), instruments));
    }
}
