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

    public async Task<Result<InstrumentDto>> Handle(
        UpdateInstrumentStatusCommand request,
        CancellationToken cancellationToken = default)
    {
        var instrument = await _repository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }
        if (string.Equals(request.Dto.Status, "PendingDisposal", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(request.Dto.Status, "Chờ thanh lý", StringComparison.OrdinalIgnoreCase))
        {
            await _repository.MarkForDisposalAsync(instrument, cancellationToken);
        }
        else
        {
            instrument.Status = request.Dto.Status;
            await _repository.UpdateAsync(instrument, cancellationToken);
        }

        var dto = new InstrumentDto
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
                "Available", "Reserved", "Dispatching", "Out-for-repair", "Sold", "Scrapped",
                "Lost", "Bị mất", "Chưa sửa chữa", "CHƯA SỬA CHỮA", "Chờ sửa chữa", "CHỜ SỬA CHỮA", "Repaired", "Đã sửa chữa", "Under-repair", "Đang sửa chữa",
                "PendingDisposal", "Chờ thanh lý", "PendingDisposalTransfer"
            }.Contains(s))
            .WithMessage("Trạng thái không hợp lệ");
    }
}
