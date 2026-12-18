using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record CreateInstrumentAssessmentCommand(
    CreateInstrumentAssessmentDto Input,
    bool CanAssessOthers,
    bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class CreateInstrumentAssessmentCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<CreateInstrumentAssessmentCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(CreateInstrumentAssessmentCommand request, CancellationToken ct)
    {
        return repository.CreateInstrumentAssessmentAsync(request.Input, request.CanAssessOthers, request.IsTechnician, ct);
    }
}

public sealed record ReviewInstrumentAssessmentCommand(long Id, ReviewBusinessInventoryDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ReviewInstrumentAssessmentCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<ReviewInstrumentAssessmentCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ReviewInstrumentAssessmentCommand request, CancellationToken ct)
    {
        return repository.ReviewInstrumentAssessmentAsync(request.Id, request.Input, ct);
    }
}

public sealed record ReviewUnrepairableOrderCommand(long RepairOrderId, ReviewBusinessInventoryDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ReviewUnrepairableOrderCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<ReviewUnrepairableOrderCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ReviewUnrepairableOrderCommand request, CancellationToken ct)
    {
        return repository.ReviewUnrepairableOrderAsync(request.RepairOrderId, request.Input, ct);
    }
}
