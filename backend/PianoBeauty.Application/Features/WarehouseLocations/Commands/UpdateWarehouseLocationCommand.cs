using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.WarehouseLocations.Commands;

public record UpdateWarehouseLocationCommand(long Id, UpdateWarehouseLocationDto Dto) : IRequest<Result<WarehouseLocationDto>>;

public class UpdateWarehouseLocationCommandHandler : IRequestHandler<UpdateWarehouseLocationCommand, Result<WarehouseLocationDto>>
{
    private readonly IWarehouseLocationRepository _locationRepository;

    public UpdateWarehouseLocationCommandHandler(IWarehouseLocationRepository locationRepository)
    {
        _locationRepository = locationRepository;
    }

    public async Task<Result<WarehouseLocationDto>> Handle(
        UpdateWarehouseLocationCommand request,
        CancellationToken cancellationToken = default)
    {
        var location = await _locationRepository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result<WarehouseLocationDto>.Failure("Không tìm thấy vị trí", 404);
        }

        var locationType = string.Equals(request.Dto.LocationType, "SPARE_PART", StringComparison.OrdinalIgnoreCase)
            ? "SPARE_PART"
            : "INSTRUMENT";
        if (!request.Dto.IsActive || locationType != "INSTRUMENT")
        {
            var holds = await _locationRepository.GetInstrumentHoldsAsync(cancellationToken);
            if (holds?.ContainsKey(location.LocationId) == true)
            {
                return Result<WarehouseLocationDto>.Failure("Không thể ngừng sử dụng ô đang giữ chỗ cho đàn.", 409);
            }
        }

        if (!request.Dto.IsActive && location.IsActive &&
            await _locationRepository.HasStockOrPendingMovementAsync([location.LocationId], cancellationToken))
        {
            return Result<WarehouseLocationDto>.Failure("Không thể xóa vị trí đang chứa hàng hoặc có giao dịch chưa hoàn tất.", 409);
        }

        location.LocationName = request.Dto.LocationName?.Trim();
        location.Description = request.Dto.Description?.Trim();
        location.LocationType = locationType;
        location.Zone = request.Dto.Zone?.Trim();
        location.Aisle = request.Dto.Aisle?.Trim();
        location.Rack = request.Dto.Rack?.Trim();
        location.QuantityBox = locationType == "SPARE_PART" ? request.Dto.QuantityBox : null;
        location.IsActive = request.Dto.IsActive;

        await _locationRepository.UpdateAsync(location);

        var dto = new WarehouseLocationDto
        {
            LocationId = location.LocationId,
            LocationCode = location.LocationCode,
            LocationName = location.LocationName,
            Description = location.Description,
            LocationType = location.LocationType,
            Zone = location.Zone,
            Aisle = location.Aisle,
            Rack = location.Rack,
            QuantityBox = location.QuantityBox,
            IsActive = location.IsActive
        };

        return Result<WarehouseLocationDto>.Success(dto);
    }
}

public class UpdateWarehouseLocationCommandValidator : AbstractValidator<UpdateWarehouseLocationCommand>
{
    public UpdateWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.LocationName)
            .MaximumLength(150).WithMessage("Tên vị trí không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Zone)
            .MaximumLength(100).WithMessage("Khu vực (Zone) không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Aisle)
            .MaximumLength(50).WithMessage("Dãy (Aisle) không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Rack)
            .MaximumLength(50).WithMessage("Kệ (Rack) không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.QuantityBox)
            .GreaterThanOrEqualTo(0).When(x => x.Dto.QuantityBox.HasValue).WithMessage("Số lượng thùng (QuantityBox) phải lớn hơn hoặc bằng 0");
    }
}
