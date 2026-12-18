using FluentValidation;
using PianoBeauty.Application.Common.Interfaces;
using MediatR;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Instruments.Commands;

public record DeleteInstrumentCommand(long Id) : IRequest<Result>;

public class DeleteInstrumentCommandHandler : IRequestHandler<DeleteInstrumentCommand, Result>
{
    private readonly IInstrumentRepository _repository;

    public DeleteInstrumentCommandHandler(IInstrumentRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(
        DeleteInstrumentCommand request,
        CancellationToken cancellationToken = default)
    {
        var instrument = await _repository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result.Failure("Không tìm thấy nhạc cụ", 404);
        }

        // Business rule: instruments are typically scrapped rather than deleted
        // Or we can implement soft delete
        instrument.Status = "Scrapped";
        await _repository.UpdateAsync(instrument);

        return Result.Success(204);
    }
}

public class DeleteInstrumentCommandValidator : AbstractValidator<DeleteInstrumentCommand>
{
    public DeleteInstrumentCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
