using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record UpdateInstrumentNotesCommand(long Id, UpdateInstrumentNotesDto Dto) : IRequest<Result<InstrumentDto>>;

public class UpdateInstrumentNotesCommandHandler : IRequestHandler<UpdateInstrumentNotesCommand, Result<InstrumentDto>>
{
    private readonly IInstrumentRepository _repository;

    public UpdateInstrumentNotesCommandHandler(IInstrumentRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<InstrumentDto>> Handle(UpdateInstrumentNotesCommand request, CancellationToken cancellationToken)
    {
        var instrument = await _repository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result<InstrumentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }

        instrument.Notes = string.IsNullOrWhiteSpace(request.Dto.Notes) ? null : request.Dto.Notes.Trim();
        await _repository.UpdateNotesAsync(instrument, cancellationToken);

        return Result<InstrumentDto>.Success(new InstrumentDto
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
        });
    }
}

public class UpdateInstrumentNotesCommandValidator : AbstractValidator<UpdateInstrumentNotesCommand>
{
    public UpdateInstrumentNotesCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.Notes).MaximumLength(1000);
    }
}
