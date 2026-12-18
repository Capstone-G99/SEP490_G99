using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.WarehouseLocations.Commands;

public record CreateWarehouseLocationCommand(CreateWarehouseLocationDto Dto) : IRequest<Result<WarehouseLocationDto>>;

public class CreateWarehouseLocationCommandHandler : IRequestHandler<CreateWarehouseLocationCommand, Result<WarehouseLocationDto>>
{
    private readonly IWarehouseLocationRepository _locationRepository;

    public CreateWarehouseLocationCommandHandler(IWarehouseLocationRepository locationRepository)
    {
        _locationRepository = locationRepository;
    }

    public async Task<Result<WarehouseLocationDto>> Handle(
        CreateWarehouseLocationCommand request,
        CancellationToken cancellationToken = default)
    {
        var locationCode = request.Dto.LocationCode.Trim();
        var locationType = string.Equals(request.Dto.LocationType, "SPARE_PART", StringComparison.OrdinalIgnoreCase)
            ? "SPARE_PART"
            : "INSTRUMENT";

        var existingLocation = await _locationRepository.GetByCodeAsync(locationCode);
        if (existingLocation is not null)
        {
            if (existingLocation.IsActive)
            {
                return Result<WarehouseLocationDto>.Failure("Mã vị trí đã tồn tại", 409);
            }

            // Mã thuộc một vị trí đã xóa mềm: khôi phục bản ghi cũ để giữ nguyên
            // khóa ngoại và cho phép người dùng tạo lại hàng/ô cùng mã.
            existingLocation.LocationName = request.Dto.LocationName?.Trim();
            existingLocation.Description = request.Dto.Description?.Trim();
            existingLocation.LocationType = locationType;
            existingLocation.Zone = request.Dto.Zone?.Trim();
            existingLocation.Aisle = request.Dto.Aisle?.Trim();
            existingLocation.Rack = request.Dto.Rack?.Trim();
            existingLocation.QuantityBox = locationType == "SPARE_PART" ? request.Dto.QuantityBox : null;
            existingLocation.IsActive = true;
            await _locationRepository.UpdateAsync(existingLocation);

            return Result<WarehouseLocationDto>.Success(MapToDto(existingLocation), 200);
        }

        var location = new WarehouseLocation
        {
            LocationCode = locationCode,
            LocationName = request.Dto.LocationName?.Trim(),
            Description = request.Dto.Description?.Trim(),
            LocationType = locationType,
            Zone = request.Dto.Zone?.Trim(),
            Aisle = request.Dto.Aisle?.Trim(),
            Rack = request.Dto.Rack?.Trim(),
            QuantityBox = locationType == "SPARE_PART" ? request.Dto.QuantityBox : null,
            IsActive = true
        };

        var created = await _locationRepository.AddAsync(location);

        return Result<WarehouseLocationDto>.Success(MapToDto(created), 201);
    }

    private static WarehouseLocationDto MapToDto(WarehouseLocation location)
    {
        return new WarehouseLocationDto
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
    }
}

public class CreateWarehouseLocationCommandValidator : AbstractValidator<CreateWarehouseLocationCommand>
{
    public CreateWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Dto.LocationCode)
            .NotEmpty().WithMessage("Mã vị trí không được để trống")
            .MaximumLength(50).WithMessage("Mã vị trí không được vượt quá 50 ký tự");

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
