using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record GetAllInstrumentsQuery(
    long? TypeId = null,
    long? BrandId = null,
    long? ModelId = null,
    long? WarehouseId = null,
    string? Status = null,
    string? Condition = null,
    long? LocationId = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20
) : IRequest<Result<PagedResult<InstrumentDto>>>;

public class GetAllInstrumentsQueryHandler : IRequestHandler<GetAllInstrumentsQuery, Result<PagedResult<InstrumentDto>>>
{
    private readonly IInstrumentRepository _instrumentRepository;

    public GetAllInstrumentsQueryHandler(IInstrumentRepository instrumentRepository)
    {
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result<PagedResult<InstrumentDto>>> Handle(GetAllInstrumentsQuery request, CancellationToken cancellationToken)
    {
        var instruments = await _instrumentRepository.GetAllAsync();

        // Apply filters
        if (request.TypeId.HasValue)
        {
            instruments = instruments.Where(i => i.InstrumentTypeId == request.TypeId.Value).ToList();
        }

        if (request.BrandId.HasValue)
        {
            instruments = instruments.Where(i => i.Model.BrandId == request.BrandId.Value).ToList();
        }

        if (request.ModelId.HasValue)
        {
            instruments = instruments.Where(i => i.ModelId == request.ModelId.Value).ToList();
        }

        if (request.WarehouseId.HasValue)
        {
            instruments = instruments.Where(i => i.WarehouseId == request.WarehouseId.Value).ToList();
        }

        if (!string.IsNullOrEmpty(request.Status))
        {
            instruments = instruments.Where(i => i.Status == request.Status).ToList();
        }

        if (!string.IsNullOrWhiteSpace(request.Condition))
        {
            instruments = instruments
                .Where(i => string.Equals(
                    i.Condition,
                    request.Condition.Trim(),
                    StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        if (request.LocationId.HasValue)
        {
            instruments = instruments.Where(i => i.LocationId == request.LocationId.Value).ToList();
        }

        if (!string.IsNullOrEmpty(request.Search))
        {
            instruments = instruments.Where(i =>
                i.InventoryNumber.Contains(request.Search) ||
                (i.SerialNumber != null && i.SerialNumber.Contains(request.Search))).ToList();
        }

        var total = instruments.Count;

        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;
        var skip = (page - 1) * pageSize;

        var pagedInstruments = instruments
            .OrderByDescending(i => i.CreatedAt)
            .Skip(skip)
            .Take(pageSize)
            .ToList();

        var dtos = pagedInstruments.Select(i => new InstrumentDto
        {
            InstrumentId = i.InstrumentId,
            InventoryNumber = i.InventoryNumber,
            BatchId = i.BatchId,
            InstrumentTypeId = i.InstrumentTypeId,
            ModelId = i.ModelId,
            SerialNumber = i.SerialNumber,
            Color = i.Color,
            Size = i.Size,
            Condition = i.Condition,
            PurchasePrice = i.PurchasePrice,
            CurrentCostPrice = i.CurrentCostPrice,
            Status = i.Status,
            WarehouseId = i.WarehouseId,
            LocationId = i.LocationId,
            Notes = i.Notes,
            CreatedAt = i.CreatedAt,
            UpdatedAt = i.UpdatedAt
        }).ToList();

        return Result<PagedResult<InstrumentDto>>.Success(new PagedResult<InstrumentDto>(dtos, total, page, pageSize));
    }
}
