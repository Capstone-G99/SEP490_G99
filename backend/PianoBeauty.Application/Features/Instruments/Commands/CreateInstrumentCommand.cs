using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record CreateInstrumentCommand(CreateInstrumentDto Dto) : IRequest<Result<InstrumentDto>>;

public class CreateInstrumentCommandHandler : IRequestHandler<CreateInstrumentCommand, Result<InstrumentDto>>
{
    private readonly IInstrumentRepository _instrumentRepository;
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IWarehouseLocationRepository _locationRepository;

    public CreateInstrumentCommandHandler(
        IInstrumentRepository instrumentRepository,
        IInstrumentModelRepository modelRepository,
        IWarehouseLocationRepository locationRepository)
    {
        _instrumentRepository = instrumentRepository;
        _modelRepository = modelRepository;
        _locationRepository = locationRepository;
    }

    public async Task<Result<InstrumentDto>> Handle(CreateInstrumentCommand request, CancellationToken cancellationToken = default)
    {
        if (await _instrumentRepository.ExistsByInventoryNumberAsync(request.Dto.InventoryNumber))
        {
            return Result<InstrumentDto>.Failure("Số kiểm kê đã tồn tại", 409);
        }

        if (!string.IsNullOrEmpty(request.Dto.SerialNumber) &&
            await _instrumentRepository.ExistsBySerialNumberAsync(request.Dto.SerialNumber))
        {
            return Result<InstrumentDto>.Failure("Số serial đã tồn tại", 409);
        }

        if (!await _modelRepository.ExistsAsync(request.Dto.ModelId))
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy model", 404);
        }

        if (request.Dto.LocationId.HasValue &&
            !await _locationRepository.ExistsAsync(request.Dto.LocationId.Value))
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy vị trí", 404);
        }
        if (request.Dto.LocationId.HasValue)
        {
            var location = await _locationRepository.GetByIdAsync(request.Dto.LocationId.Value);
            if (location is null || !location.IsActive ||
                !string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase))
            {
                return Result<InstrumentDto>.Failure("Ô lưu kho nhạc cụ không hợp lệ hoặc đã bị xóa", 409);
            }

            var occupied = await _instrumentRepository.GetOccupiedLocationIdsAsync(
                [request.Dto.LocationId.Value], cancellationToken: cancellationToken);
            var options = await _locationRepository.GetWithCountAsync();
            var reserved = options?.Any(o => o.Location.LocationId == request.Dto.LocationId.Value && o.InstrumentCount > 0) == true;
            if (occupied.Contains(request.Dto.LocationId.Value) || reserved)
            {
                return Result<InstrumentDto>.Failure("Mỗi ô chỉ được chứa một cây đàn", 409);
            }
        }

        var instrument = new Instrument
        {
            InventoryNumber = request.Dto.InventoryNumber,
            BatchId = request.Dto.BatchId,
            InstrumentTypeId = request.Dto.InstrumentTypeId,
            ModelId = request.Dto.ModelId,
            SerialNumber = request.Dto.SerialNumber,
            Color = request.Dto.Color,
            Size = request.Dto.Size,
            Year = request.Dto.Year,
            Condition = request.Dto.Condition,
            PurchasePrice = request.Dto.PurchasePrice,
            CurrentCostPrice = request.Dto.CurrentCostPrice,
            Status = InventoryLifecycle.NormalizeCondition(request.Dto.Condition) == "Unrepairable"
                ? "PendingDisposal"
                : (!string.IsNullOrWhiteSpace(request.Dto.Condition) &&
                !string.Equals(request.Dto.Condition.Trim(), "New", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(request.Dto.Condition.Trim(), "Mới", StringComparison.OrdinalIgnoreCase))
                ? "Out-for-repair"
                : "Available",
            LocationId = request.Dto.LocationId,
            Notes = request.Dto.Notes,
            ReceivedAt = DateTime.UtcNow
        };

        var created = await _instrumentRepository.AddAsync(instrument);

        var dto = MapToDto(created);
        return Result<InstrumentDto>.Success(dto, 201);
    }

    private static InstrumentDto MapToDto(Instrument instrument)
    {
        return new InstrumentDto
        {
            InstrumentId = instrument.InstrumentId,
            InventoryNumber = instrument.InventoryNumber,
            BatchId = instrument.BatchId,
            InstrumentTypeId = instrument.InstrumentTypeId,
            InstrumentTypeName = instrument.InstrumentType?.TypeName,
            ModelId = instrument.ModelId,
            ModelName = instrument.Model?.ModelName,
            BrandName = instrument.Model?.Brand?.BrandName,
            SerialNumber = instrument.SerialNumber,
            Color = instrument.Color,
            Size = instrument.Size,
            Year = instrument.Year,
            Condition = instrument.Condition,
            PurchasePrice = instrument.PurchasePrice,
            CurrentCostPrice = instrument.CurrentCostPrice,
            SellingPrice = instrument.SellingPrice,
            Status = instrument.Status,
            LocationId = instrument.LocationId,
            Notes = instrument.Notes,
            CreatedAt = instrument.CreatedAt,
            UpdatedAt = instrument.UpdatedAt
        };
    }
}

public class CreateInstrumentCommandValidator : AbstractValidator<CreateInstrumentCommand>
{
    public CreateInstrumentCommandValidator()
    {
        RuleFor(x => x.Dto.InventoryNumber)
            .NotEmpty().WithMessage("Số kiểm kê không được để trống")
            .MaximumLength(100).WithMessage("Số kiểm kê không được vượt quá 100 ký tự");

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
