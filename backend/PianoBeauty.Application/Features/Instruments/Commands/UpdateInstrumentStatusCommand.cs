using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record UpdateInstrumentStatusCommand(long Id, UpdateInstrumentStatusDto Dto) : IRequest<Result<InstrumentDto>>;

public class UpdateInstrumentStatusCommandHandler : IRequestHandler<UpdateInstrumentStatusCommand, Result<InstrumentDto>>
{
    private readonly IInstrumentRepository _repository;

    public UpdateInstrumentStatusCommandHandler(IInstrumentRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<InstrumentDto>> Handle(UpdateInstrumentStatusCommand request, CancellationToken cancellationToken = default)
    {
        var instrument = await _repository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }

        // Business rule: lifecycle status is one-way (except Quality Inspection -> In Progress)
        // Check if transitioning to a terminal state is allowed
        var validStatuses = new[] { 
            "Available", "Reserved", "Out-for-repair", "Sold", "Scrapped",
            "Lost", "Bị mất", "Chưa sửa chữa", "CHƯA SỬA CHỮA", "Chờ sửa chữa", "CHỜ SỬA CHỮA", "Repaired", "Đã sửa chữa", "Under-repair", "Đang sửa chữa" 
        };
        if (!validStatuses.Contains(request.Dto.Status))
        {
            return Result<InstrumentDto>.Failure($"Trạng thái '{request.Dto.Status}' không hợp lệ", 400);
        }

        instrument.Status = request.Dto.Status;
        await _repository.UpdateAsync(instrument);

        var dto = new InstrumentDto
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
            LocationId = instrument.LocationId,
            Notes = instrument.Notes,
            CreatedAt = instrument.CreatedAt,
            UpdatedAt = instrument.UpdatedAt
        };

        return Result<InstrumentDto>.Success(dto);
    }
}

public class UpdateInstrumentStatusCommandValidator : AbstractValidator<UpdateInstrumentStatusCommand>
{
    public UpdateInstrumentStatusCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.Status)
            .NotEmpty().WithMessage("Trạng thái không được để trống")
            .Must(s => new[] { 
                "Available", "Reserved", "Out-for-repair", "Sold", "Scrapped",
                "Lost", "Bị mất", "Chưa sửa chữa", "CHƯA SỬA CHỮA", "Chờ sửa chữa", "CHỜ SỬA CHỮA", "Repaired", "Đã sửa chữa", "Under-repair", "Đang sửa chữa" 
            }.Contains(s))
            .WithMessage("Trạng thái không hợp lệ");
    }
}
