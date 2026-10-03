using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record GetInstrumentByIdQuery(long Id) : IRequest<Result<InstrumentDetailDto>>;

public class GetInstrumentByIdQueryHandler : IRequestHandler<GetInstrumentByIdQuery, Result<InstrumentDetailDto>>
{
    private readonly IInstrumentRepository _instrumentRepository;

    public GetInstrumentByIdQueryHandler(IInstrumentRepository instrumentRepository)
    {
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result<InstrumentDetailDto>> Handle(GetInstrumentByIdQuery request, CancellationToken cancellationToken)
    {
        var instrument = await _instrumentRepository.GetByIdWithDetailsAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDetailDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }

        var dto = new InstrumentDetailDto
        {
            InstrumentId = instrument.InstrumentId,
            InventoryNumber = instrument.InventoryNumber,
            BatchId = instrument.BatchId,
            InstrumentTypeId = instrument.InstrumentTypeId,
            ModelId = instrument.ModelId,
            SerialNumber = instrument.SerialNumber,
            Color = instrument.Color,
            Size = instrument.Size,
            Condition = instrument.Condition,
            PurchasePrice = instrument.PurchasePrice,
            CurrentCostPrice = instrument.CurrentCostPrice,
            Status = instrument.Status,
            WarehouseId = instrument.WarehouseId,
            LocationId = instrument.LocationId,
            Notes = instrument.Notes,
            CreatedAt = instrument.CreatedAt,
            UpdatedAt = instrument.UpdatedAt,
            InstrumentType = instrument.InstrumentType != null ? new InstrumentTypeSummaryDto
            {
                InstrumentTypeId = instrument.InstrumentType.InstrumentTypeId,
                TypeName = instrument.InstrumentType.TypeName
            } : null,
            Model = instrument.Model != null ? new ModelSummaryDto
            {
                ModelId = instrument.Model.ModelId,
                ModelName = instrument.Model.ModelName,
                Brand = instrument.Model.Brand != null ? new BrandSummaryDto
                {
                    BrandId = instrument.Model.Brand.BrandId,
                    BrandName = instrument.Model.Brand.BrandName
                } : null
            } : null,
            Batch = instrument.Batch != null ? new BatchSummaryDto
            {
                BatchId = instrument.Batch.BatchId,
                BatchCode = instrument.Batch.BatchCode
            } : null,
            Warehouse = instrument.Warehouse != null ? new WarehouseSummaryDto
            {
                WarehouseId = instrument.Warehouse.WarehouseId,
                WarehouseName = instrument.Warehouse.WarehouseName
            } : null,
            Location = instrument.Location != null ? new LocationSummaryDto
            {
                LocationId = instrument.Location.LocationId,
                LocationCode = instrument.Location.LocationCode
            } : null
        };

        return Result<InstrumentDetailDto>.Success(dto);
    }
}
