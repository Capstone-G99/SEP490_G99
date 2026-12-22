using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SpareParts.DTOs;

namespace PianoBeauty.Application.Features.SpareParts.Queries;

/// <summary>
/// Truy vấn danh sách linh kiện theo các bộ lọc tùy chọn (search/category/belowThreshold).
/// </summary>
/// <param name="Search">Từ khóa tìm kiếm (PartName/PartCode/Description, không phân biệt hoa thường).</param>
/// <param name="Category">Lọc theo Category chính xác; null/empty = bỏ qua.</param>
/// <param name="BelowThreshold">true = chỉ trả Items StockQuantity &lt; MinStockThreshold; null = bỏ qua.</param>
public sealed record GetSparePartsQuery(
    string? Search = null,
    string? Category = null,
    bool? BelowThreshold = null)
    : IRequest<Result<IReadOnlyList<SparePartDto>>>;

public sealed class GetSparePartsQueryHandler
    : IRequestHandler<GetSparePartsQuery, Result<IReadOnlyList<SparePartDto>>>
{
    private readonly ISparePartRepository _repository;

    public GetSparePartsQueryHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Thực hiện truy vấn danh sách linh kiện theo UC-XX (specs/features.md FE4).
    ///   - Rule A: Hỗ trợ filter `search` (không phân biệt hoa thường, match PartName/PartCode/Description).
    ///   - Rule B: Hỗ trợ filter `category` chính xác.
    ///   - Rule C: Hỗ trợ filter `belowThreshold=true` → chỉ Items StockQuantity &lt; MinStockThreshold.
    ///   - Trả 200 với danh sách DTO; 500 nếu lỗi hệ thống (qua GlobalExceptionMiddleware).
    /// </summary>
    /// <param name="request">Query chứa Search/Category/BelowThreshold (đã qua controller).</param>
    /// <param name="cancellationToken">Token hủy.</param>
    /// <returns>Result&lt;IReadOnlyList&lt;SparePartDto&gt;&gt; — danh sách DTO với IsBelowThreshold computed.</returns>
    public async Task<Result<IReadOnlyList<SparePartDto>>> Handle(
        GetSparePartsQuery request,
        CancellationToken cancellationToken)
    {
        var items = await _repository.GetAllAsync(request.Search, request.Category, request.BelowThreshold, cancellationToken);
        var ids = items.Select(i => i.SparePartId).ToList();
        var boxCounts = await _repository.GetBoxCountsAsync(ids, cancellationToken);
        var pending = await _repository.GetPendingWorkshopQuantitiesAsync(ids, cancellationToken);
        var priceBranches = await _repository.GetPriceBranchesAsync(ids, cancellationToken);

        var dtos = items
            .Select(sp =>
        {
            var dto = MapToDto(sp);
            dto.AvailableForRepair = Math.Max(0m, sp.StockQuantity - pending.GetValueOrDefault(sp.SparePartId));
            dto.TotalBoxes = boxCounts.TryGetValue(sp.SparePartId, out var count) ? count : 0;
            dto.PriceBranches = priceBranches.TryGetValue(sp.SparePartId, out var branches) ? branches : new();
            return dto;
        })
            .ToList();

        return Result<IReadOnlyList<SparePartDto>>.Success(dtos);
    }

    private static SparePartDto MapToDto(Domain.Entities.SparePart sp)
    {
        return new()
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
            LocationId = sp.LocationId,
            LocationCode = sp.Location?.LocationCode,
            LocationName = sp.Location?.LocationName,
            CreatedAt = sp.CreatedAt,
            UpdatedAt = sp.UpdatedAt
        };
    }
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
        {
            return Result<SparePartDto>.Failure("Không tìm thấy linh kiện", 404);
        }

        var boxCounts = await _repository.GetBoxCountsAsync(new[] { sp.SparePartId }, cancellationToken);
        var priceBranches = await _repository.GetPriceBranchesAsync(new[] { sp.SparePartId }, cancellationToken);
        var dto = MapToDto(sp);
        dto.TotalBoxes = boxCounts.TryGetValue(sp.SparePartId, out var count) ? count : 0;
        dto.PriceBranches = priceBranches.TryGetValue(sp.SparePartId, out var branches) ? branches : new();

        return Result<SparePartDto>.Success(dto);
    }

    private static SparePartDto MapToDto(Domain.Entities.SparePart sp)
    {
        return new()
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
            LocationId = sp.LocationId,
            LocationCode = sp.Location?.LocationCode,
            LocationName = sp.Location?.LocationName,
            CreatedAt = sp.CreatedAt,
            UpdatedAt = sp.UpdatedAt
        };
    }
}
