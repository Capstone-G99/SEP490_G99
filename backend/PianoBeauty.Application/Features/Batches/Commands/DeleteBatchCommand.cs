using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Batches.Commands;

public record DeleteBatchCommand(long Id) : IRequest<Result>;

public class DeleteBatchCommandHandler : IRequestHandler<DeleteBatchCommand, Result>
{
    private readonly IBatchRepository _repository;

    public DeleteBatchCommandHandler(IBatchRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(DeleteBatchCommand request, CancellationToken cancellationToken = default)
    {
        var batch = await _repository.GetByIdAsync(request.Id);
        if (batch == null)
        {
            return Result.Failure("Không tìm thấy lô hàng", 404);
        }

        // Check if batch has instruments
        var batchWithInstruments = await _repository.GetByIdWithInstrumentsAsync(request.Id);
        if (batchWithInstruments?.Instruments?.Any() == true)
        {
            return Result.Failure("Không thể xóa lô hàng đã có nhạc cụ", 409);
        }

        // Soft delete by setting BatchCode to empty or marking as inactive
        // For now, we can implement as a hard delete if no instruments exist
        // or add an IsDeleted flag to the entity
        
        return Result.Failure("Lô hàng không thể bị xóa. Chỉ có thể cập nhật.", 422);
    }
}

public class DeleteBatchCommandValidator : AbstractValidator<DeleteBatchCommand>
{
    public DeleteBatchCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
