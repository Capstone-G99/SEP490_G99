using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record AssignReceivingTechnicianCommand(
    long ReceivingRecordId,
    AssignReceivingTechnicianDto Dto) : IRequest<Result<ReceivingRecordDto>>;

public sealed class AssignReceivingTechnicianCommandHandler
    : IRequestHandler<AssignReceivingTechnicianCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AssignReceivingTechnicianCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        AssignReceivingTechnicianCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);

        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        record.AssignedTechnicianId = request.Dto.TechnicianId;
        record.UpdatedAt = DateTime.UtcNow;

        await _uow.ReceivingRecords.UpdateAsync(record, cancellationToken);
        await _uow.SaveChangesAsync(cancellationToken);

        var hydrated = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken) ?? record;

        var latestInspection = hydrated.Inspections
            .OrderByDescending(i => i.InspectionDate)
            .ThenByDescending(i => i.ReceivingInspectionId)
            .FirstOrDefault();

        return Result<ReceivingRecordDto>.Success(
            GetReceivingRecordByIdQueryHandler.MapToDto(hydrated, latestInspection), 200);
    }
}
