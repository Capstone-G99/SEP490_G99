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

    public async Task<Result<WarehouseLocationDto>> Handle(UpdateWarehouseLocationCommand request, CancellationToken cancellationToken = default)
    {
        var location = await _locationRepository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result<WarehouseLocationDto>.Failure("Không tìm thấy vị trí", 404);
        }

        location.LocationName = request.Dto.LocationName;
        location.Description = request.Dto.Description;
        location.IsActive = request.Dto.IsActive;

        await _locationRepository.UpdateAsync(location);

        var dto = new WarehouseLocationDto
        {
            LocationId = location.LocationId,
            WarehouseId = location.WarehouseId,
            LocationCode = location.LocationCode,
            StorageType = location.StorageType,
            ZoneCode = location.ZoneCode,
            AisleCode = location.AisleCode,
            RackCode = location.RackCode,
            BinCode = location.BinCode,
            LocationName = location.LocationName,
            Description = location.Description,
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
    }
}
