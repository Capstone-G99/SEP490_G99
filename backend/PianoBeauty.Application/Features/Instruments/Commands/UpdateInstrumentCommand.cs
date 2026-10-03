using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record UpdateInstrumentCommand(long Id, UpdateInstrumentDto Dto) : IRequest<Result<InstrumentDto>>;

public class UpdateInstrumentCommandHandler : IRequestHandler<UpdateInstrumentCommand, Result<InstrumentDto>>
{
    private readonly IInstrumentRepository _instrumentRepository;
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IWarehouseRepository _warehouseRepository;
    private readonly IWarehouseLocationRepository _locationRepository;

    public UpdateInstrumentCommandHandler(
        IInstrumentRepository instrumentRepository,
        IInstrumentModelRepository modelRepository,
        IWarehouseRepository warehouseRepository,
        IWarehouseLocationRepository locationRepository)
    {
        _instrumentRepository = instrumentRepository;
        _modelRepository = modelRepository;
        _warehouseRepository = warehouseRepository;
        _locationRepository = locationRepository;
    }

    public async Task<Result<InstrumentDto>> Handle(UpdateInstrumentCommand request, CancellationToken cancellationToken = default)
    {
        var instrument = await _instrumentRepository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }

        if (!string.IsNullOrEmpty(request.Dto.SerialNumber) &&
            await _instrumentRepository.ExistsBySerialNumberAsync(request.Dto.SerialNumber, request.Id))
        {
            return Result<InstrumentDto>.Failure("Số serial đã tồn tại", 409);
        }

        if (!await _modelRepository.ExistsAsync(request.Dto.ModelId))
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy model", 404);
        }

        if (request.Dto.WarehouseId.HasValue &&
            !await _warehouseRepository.ExistsAsync(request.Dto.WarehouseId.Value))
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy kho", 404);
        }

        if (request.Dto.LocationId.HasValue &&
            !await _locationRepository.ExistsAsync(request.Dto.LocationId.Value))
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy vị trí", 404);
        }

        instrument.InstrumentTypeId = request.Dto.InstrumentTypeId;
        instrument.ModelId = request.Dto.ModelId;
        instrument.SerialNumber = request.Dto.SerialNumber;
        instrument.Color = request.Dto.Color;
        instrument.Size = request.Dto.Size;
        instrument.Condition = request.Dto.Condition;
        instrument.PurchasePrice = request.Dto.PurchasePrice;
        instrument.CurrentCostPrice = request.Dto.CurrentCostPrice;
        instrument.Status = request.Dto.Status;
        instrument.WarehouseId = request.Dto.WarehouseId;
        instrument.LocationId = request.Dto.LocationId;
        instrument.Notes = request.Dto.Notes;

        await _instrumentRepository.UpdateAsync(instrument);

        var dto = MapToDto(instrument);
        return Result<InstrumentDto>.Success(dto);
    }

    private static InstrumentDto MapToDto(Instrument instrument)
    {
        return new InstrumentDto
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
            UpdatedAt = instrument.UpdatedAt
        };
    }
}

public class UpdateInstrumentCommandValidator : AbstractValidator<UpdateInstrumentCommand>
{
    public UpdateInstrumentCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.InstrumentTypeId)
            .GreaterThan(0).WithMessage("Loại nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.ModelId)
            .GreaterThan(0).WithMessage("Model không hợp lệ");

        RuleFor(x => x.Dto.SerialNumber)
            .MaximumLength(100).WithMessage("Số serial không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Color)
            .MaximumLength(50).WithMessage("Màu sắc không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Size)
            .MaximumLength(50).WithMessage("Kích thước không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Condition)
            .NotEmpty().WithMessage("Tình trạng không được để trống");

        RuleFor(x => x.Dto.PurchasePrice)
            .GreaterThanOrEqualTo(0).WithMessage("Giá mua không được âm");

        RuleFor(x => x.Dto.CurrentCostPrice)
            .GreaterThanOrEqualTo(0).WithMessage("Giá thành không được âm");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
