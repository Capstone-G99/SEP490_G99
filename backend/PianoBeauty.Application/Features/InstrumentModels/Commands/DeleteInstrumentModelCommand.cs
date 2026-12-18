using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.InstrumentModels.Commands;

public record DeleteInstrumentModelCommand(long Id) : IRequest<Result>;

public class DeleteInstrumentModelCommandHandler : IRequestHandler<DeleteInstrumentModelCommand, Result>
{
    private readonly IInstrumentModelRepository _repository;

    public DeleteInstrumentModelCommandHandler(IInstrumentModelRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(
        DeleteInstrumentModelCommand request,
        CancellationToken cancellationToken = default)
    {
        var model = await _repository.GetByIdAsync(request.Id);
        if (model == null)
        {
            return Result.Failure("Không tìm thấy model", 404);
        }

        // Soft delete - archived, never deleted per business rule
        model.IsActive = false;
        await _repository.UpdateAsync(model);

        return Result.Success(204);
    }
}

public class DeleteInstrumentModelCommandValidator : AbstractValidator<DeleteInstrumentModelCommand>
{
    public DeleteInstrumentModelCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
