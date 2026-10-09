using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SpareParts.DTOs;

namespace PianoBeauty.Application.Features.SpareParts.Queries;

public sealed record GetSparePartsQuery(
    string? Search = null,
    string? Category = null)
    : IRequest<Result<IReadOnlyList<SparePartDto>>>;

public sealed class GetSparePartsQueryHandler
    : IRequestHandler<GetSparePartsQuery, Result<IReadOnlyList<SparePartDto>>>
{
    private readonly ISparePartRepository _repository;

    public GetSparePartsQueryHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<SparePartDto>>> Handle(
        GetSparePartsQuery request,
        CancellationToken cancellationToken)
    {
        var items = await _repository.GetAllAsync(request.Search, request.Category, cancellationToken);
        var dtos = items.Select(MapToDto).ToList();
        return Result<IReadOnlyList<SparePartDto>>.Success(dtos);
    }

    private static SparePartDto MapToDto(Domain.Entities.SparePart sp) => new()
    {
        SparePartId = sp.SparePartId,
        PartCode = sp.PartCode,
        PartName = sp.PartName,
        Description = sp.Description,
        Category = sp.Category,
        Unit = sp.Unit,
        StockQuantity = sp.StockQuantity,
        MinStockThreshold = sp.MinStockThreshold,
        UnitPrice = sp.UnitPrice,
        CreatedAt = sp.CreatedAt,
        UpdatedAt = sp.UpdatedAt
    };
}

public sealed record GetSparePartByIdQuery(long Id)
    : IRequest<Result<SparePartDto>>;

public sealed class GetSparePartByIdQueryHandler
    : IRequestHandler<GetSparePartByIdQuery, Result<SparePartDto>>
{
    private readonly ISparePartRepository _repository;

    public GetSparePartByIdQueryHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<SparePartDto>> Handle(
        GetSparePartByIdQuery request,
        CancellationToken cancellationToken)
    {
        var sp = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (sp is null)
            return Result<SparePartDto>.Failure("Không tìm thấy linh kiện", 404);
        return Result<SparePartDto>.Success(MapToDto(sp));
    }

    private static SparePartDto MapToDto(Domain.Entities.SparePart sp) => new()
    {
        SparePartId = sp.SparePartId,
        PartCode = sp.PartCode,
        PartName = sp.PartName,
        Description = sp.Description,
        Category = sp.Category,
        Unit = sp.Unit,
        StockQuantity = sp.StockQuantity,
        MinStockThreshold = sp.MinStockThreshold,
        UnitPrice = sp.UnitPrice,
        CreatedAt = sp.CreatedAt,
        UpdatedAt = sp.UpdatedAt
    };
}
