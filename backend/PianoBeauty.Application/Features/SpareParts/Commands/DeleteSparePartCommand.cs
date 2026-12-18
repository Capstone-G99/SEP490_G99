using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.SpareParts.Commands;

public sealed record DeleteSparePartCommand(long Id) : IRequest<Result<bool>>;

public sealed class DeleteSparePartCommandHandler
    : IRequestHandler<DeleteSparePartCommand, Result<bool>>
{
    private readonly ISparePartRepository _repository;

    public DeleteSparePartCommandHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<bool>> Handle(
        DeleteSparePartCommand request,
        CancellationToken cancellationToken)
    {
        if (!await _repository.ExistsAsync(request.Id, cancellationToken))
        {
            return Result<bool>.Failure("Không tìm thấy linh kiện", 404);
        }

        var deleted = await _repository.DeleteAsync(request.Id, cancellationToken);
        return deleted
            ? Result<bool>.Success(true, 204)
            : Result<bool>.Failure("Không thể xóa linh kiện", 500);
    }
}
