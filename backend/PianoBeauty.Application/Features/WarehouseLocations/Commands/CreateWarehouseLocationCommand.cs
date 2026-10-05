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
    private readonly IWarehouseRepository _warehouseRepository;

    public CreateWarehouseLocationCommandHandler(
        IWarehouseLocationRepository locationRepository,
        IWarehouseRepository warehouseRepository)
    {
        _locationRepository = locationRepository;
        _warehouseRepository = warehouseRepository;
    }

    public async Task<Result<WarehouseLocationDto>> Handle(CreateWarehouseLocationCommand request, CancellationToken cancellationToken = default)
    {
        if (!await _warehouseRepository.ExistsAsync(request.Dto.WarehouseId))
        {
            return Result<WarehouseLocationDto>.Failure("Không tìm thấy kho", 404);
        }

        if (await _locationRepository.ExistsByWarehouseAndCodeAsync(request.Dto.WarehouseId, request.Dto.LocationCode))
        {
            return Result<WarehouseLocationDto>.Failure("Mã vị trí đã tồn tại trong kho này", 409);
        }

        var location = new WarehouseLocation
        {
            WarehouseId = request.Dto.WarehouseId,
            LocationCode = request.Dto.LocationCode,
            LocationName = request.Dto.LocationName,
            Description = request.Dto.Description,
            IsActive = true
        };

        var created = await _locationRepository.AddAsync(location);

        var dto = new WarehouseLocationDto
        {
            LocationId = created.LocationId,
            WarehouseId = created.WarehouseId,
            LocationCode = created.LocationCode,
            LocationName = created.LocationName,
            Description = created.Description,
            IsActive = created.IsActive
        };

        return Result<WarehouseLocationDto>.Success(dto, 201);
    }
}

public class CreateWarehouseLocationCommandValidator : AbstractValidator<CreateWarehouseLocationCommand>
{
    public CreateWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Dto.WarehouseId)
            .GreaterThan(0).WithMessage("Kho không hợp lệ");

        RuleFor(x => x.Dto.LocationCode)
            .NotEmpty().WithMessage("Mã vị trí không được để trống")
            .MaximumLength(50).WithMessage("Mã vị trí không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.LocationName)
            .MaximumLength(150).WithMessage("Tên vị trí không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
