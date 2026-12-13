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

    /// <summary>UC-05 archival: retains the instrument ID and returns 409 for linked or non-Available stock; an unreferenced Available instrument may be marked Scrapped (204).</summary>
    public async Task<Result> Handle(DeleteInstrumentCommand request, CancellationToken cancellationToken = default)
    {
        var instrument = await _repository.GetByIdAsync(request.Id);
        if (instrument == null)
        {
            return Result.Failure("Không tìm thấy nhạc cụ", 404);
        }

        if (!string.Equals(instrument.Status, "Available", StringComparison.OrdinalIgnoreCase)
            || await _repository.HasReferencesAsync(request.Id, cancellationToken))
            return Result.Failure("Không thể loại bỏ đàn đang có ràng buộc trạng thái hoặc lịch sử giao dịch", 409);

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
