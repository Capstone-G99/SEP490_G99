using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.InstrumentTypes.Commands;

public record DeleteInstrumentTypeCommand(long Id) : IRequest<Result>;

public class DeleteInstrumentTypeCommandHandler : IRequestHandler<DeleteInstrumentTypeCommand, Result>
{
    private readonly IInstrumentTypeRepository _repository;

    public DeleteInstrumentTypeCommandHandler(IInstrumentTypeRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(
        DeleteInstrumentTypeCommand request,
        CancellationToken cancellationToken = default)
    {
        var instrumentType = await _repository.GetByIdAsync(request.Id);
        if (instrumentType == null)
        {
            return Result.Failure("Không tìm thấy loại nhạc cụ", 404);
        }

        // Soft delete - set IsActive to false (archived, never deleted per business rule)
        instrumentType.IsActive = false;
        await _repository.UpdateAsync(instrumentType);

        return Result.Success(204);
    }
}

public class DeleteInstrumentTypeCommandValidator : AbstractValidator<DeleteInstrumentTypeCommand>
{
    public DeleteInstrumentTypeCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
