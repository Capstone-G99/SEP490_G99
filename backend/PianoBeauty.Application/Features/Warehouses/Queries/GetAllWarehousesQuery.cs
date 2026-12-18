using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Warehouses.DTOs;

namespace PianoBeauty.Application.Features.Warehouses.Queries;

public record GetAllWarehousesQuery(string? Status = null) : IRequest<Result<IReadOnlyList<WarehouseDto>>>;

public class GetAllWarehousesQueryHandler : IRequestHandler<GetAllWarehousesQuery, Result<IReadOnlyList<WarehouseDto>>>
{
    private readonly IWarehouseRepository _repository;

    public GetAllWarehousesQueryHandler(IWarehouseRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<WarehouseDto>>> Handle(
        GetAllWarehousesQuery request,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Domain.Entities.Warehouse> warehouses;

        if (!string.IsNullOrEmpty(request.Status))
        {
            warehouses = await _repository.GetByStatusAsync(request.Status);
        }
        else
        {
            warehouses = await _repository.GetAllAsync();
        }

        var dtos = warehouses
            .Select(w => new WarehouseDto
        {
            WarehouseId = w.WarehouseId,
            WarehouseCode = w.WarehouseCode,
            WarehouseName = w.WarehouseName,
            Address = w.Address,
            Status = w.Status,
            CreatedAt = w.CreatedAt,
            UpdatedAt = w.UpdatedAt
        })
            .ToList();

        return Result<IReadOnlyList<WarehouseDto>>.Success(dtos);
    }
}
