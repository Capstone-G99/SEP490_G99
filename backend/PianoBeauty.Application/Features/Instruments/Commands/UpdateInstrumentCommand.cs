using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record UpdateInstrumentCommand(long Id, UpdateInstrumentDto Dto) : IRequest<Result<InstrumentDto>>;

public class UpdateInstrumentCommandHandler : IRequestHandler<UpdateInstrumentCommand, Result<InstrumentDto>>
{
    private readonly IInstrumentRepository _instrumentRepository;
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IWarehouseLocationRepository _locationRepository;

    public UpdateInstrumentCommandHandler(
        IInstrumentRepository instrumentRepository,
        IInstrumentModelRepository modelRepository,
        IWarehouseLocationRepository locationRepository)
    {
        _instrumentRepository = instrumentRepository;
        _modelRepository = modelRepository;
        _locationRepository = locationRepository;
    }

    /// <summary>UC-05: updates editable fields, rejecting Reserved/Dispatching stock with 409 before any mutation; existing price/location constraints remain enforced.</summary>
    public async Task<Result<InstrumentDto>> Handle(UpdateInstrumentCommand request, CancellationToken cancellationToken = default)
    {
        var instrument = await _instrumentRepository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }
        if (new[] { "Reserved", "Dispatching", "Chờ xuất", "Đang xuất" }.Contains(instrument.Status, StringComparer.OrdinalIgnoreCase))
            return Result<InstrumentDto>.Failure("Không thể chỉnh sửa đàn đang chờ xuất hoặc đang xuất kho", 409);
        if (request.Dto.PurchasePrice != instrument.PurchasePrice || request.Dto.CurrentCostPrice != instrument.CurrentCostPrice)
            return Result<InstrumentDto>.Failure("Giá nhập theo nhóm phiên bản và giá vốn theo tiêu hao thực tế; không sửa giá riêng từng đàn", 409);

        if (!string.IsNullOrEmpty(request.Dto.SerialNumber) &&
            await _instrumentRepository.ExistsBySerialNumberAsync(request.Dto.SerialNumber, request.Id))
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
                [request.Dto.LocationId.Value], request.Id, cancellationToken);
            var options = await _locationRepository.GetWithCountAsync();
            var ownCellCount = instrument.LocationId == request.Dto.LocationId ? 1 : 0;
            var reserved = options?.Any(o => o.Location.LocationId == request.Dto.LocationId.Value && o.InstrumentCount > ownCellCount) == true;
            if (occupied.Contains(request.Dto.LocationId.Value) || reserved)
            {
                return Result<InstrumentDto>.Failure("Mỗi ô chỉ được chứa một cây đàn", 409);
            }
        }

        instrument.InstrumentTypeId = request.Dto.InstrumentTypeId;
        instrument.ModelId = request.Dto.ModelId;
        instrument.SerialNumber = request.Dto.SerialNumber;
        instrument.Year = request.Dto.Year;
        instrument.Condition = request.Dto.Condition;
        instrument.PurchasePrice = request.Dto.PurchasePrice;
        instrument.CurrentCostPrice = request.Dto.CurrentCostPrice;
        instrument.Status = request.Dto.Status;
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
            InstrumentTypeId = instrument.InstrumentTypeId,
            ModelId = instrument.ModelId,
            SerialNumber = instrument.SerialNumber,
            Year = instrument.Year,
            Condition = instrument.Condition,
            PurchasePrice = instrument.PurchasePrice,
            CurrentCostPrice = instrument.CurrentCostPrice,
            SellingPrice = instrument.SellingPrice,
            GroupSellingPrice = instrument.GroupSellingPrice,
            SellingPriceOverride = instrument.SellingPriceOverride,
            Status = instrument.Status,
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
