using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record ReceivingRepairTechnicianDto(long UserId, string Username, string FullName);
public sealed record GetReceivingRepairTechniciansQuery : IRequest<Result<IReadOnlyList<ReceivingRepairTechnicianDto>>>;

public sealed class GetReceivingRepairTechniciansQueryHandler
    : IRequestHandler<GetReceivingRepairTechniciansQuery, Result<IReadOnlyList<ReceivingRepairTechnicianDto>>>
{
    private readonly IUserRepository _users;
    public GetReceivingRepairTechniciansQueryHandler(IUserRepository users) => _users = users;

    public async Task<Result<IReadOnlyList<ReceivingRepairTechnicianDto>>> Handle(GetReceivingRepairTechniciansQuery request, CancellationToken cancellationToken)
    {
        var users = await _users.GetAllAsync(cancellationToken);
        var technicians = users
            .Where(user => user.IsActive && string.Equals(user.Role?.RoleCode, "REPAIR_TECHNICIAN", StringComparison.OrdinalIgnoreCase))
            .Select(user => new ReceivingRepairTechnicianDto(user.UserId, user.Username, user.FullName))
            .ToList();
        return Result<IReadOnlyList<ReceivingRepairTechnicianDto>>.Success(technicians);
    }
}

public sealed record AssignReceivingRepairTechnicianCommand(long ReceivingRecordId, long TechnicianId)
    : IRequest<Result<ReceivingRecordDto>>;

public sealed class AssignReceivingRepairTechnicianCommandHandler
    : IRequestHandler<AssignReceivingRepairTechnicianCommand, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _records;
    private readonly IReceivingInstrumentRepository _instruments;
    private readonly IUserRepository _users;

    public AssignReceivingRepairTechnicianCommandHandler(
        IReceivingRecordRepository records,
        IReceivingInstrumentRepository instruments,
        IUserRepository users)
    {
        _records = records;
        _instruments = instruments;
        _users = users;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(AssignReceivingRepairTechnicianCommand request, CancellationToken cancellationToken)
    {
        var record = await _records.GetByIdWithDetailsAsync(request.ReceivingRecordId, cancellationToken);
        if (record is null) return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập kho", 404);
        if (record.Status is not ("Draft" or "Inspecting" or "AwaitingRepairAssessment"))
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái có thể phân công đánh giá", 409);

        var used = record.Instruments.Where(UsedRepairAssessmentGuard.IsUsed).ToList();
        if (used.Count == 0) return Result<ReceivingRecordDto>.Failure("Phiếu nhập không có đàn cũ cần đánh giá", 409);

        var technician = await _users.GetByIdAsync(request.TechnicianId, cancellationToken);
        if (technician is null || !technician.IsActive ||
            !string.Equals(technician.Role?.RoleCode, "REPAIR_TECHNICIAN", StringComparison.OrdinalIgnoreCase))
            return Result<ReceivingRecordDto>.Failure("Nhân viên được chọn không phải Repair Technician đang hoạt động", 400);

        record.RepairTechnicianId = technician.UserId;
        record.RepairTechnician = technician;
        record.Status = "AwaitingRepairAssessment";
        foreach (var line in used)
        {
            line.RepairAssessmentStatus = "Pending";
            line.RepairAssessmentNotes = null;
            line.RepairAssessedBy = null;
            line.RepairAssessedAt = null;
            await _instruments.UpdateAsync(line, cancellationToken);
        }
        await _records.UpdateAsync(record, cancellationToken);
        return Result<ReceivingRecordDto>.Success(GetReceivingRecordByIdQueryHandler.MapToDto(record, record.Inspections.OrderByDescending(x => x.CreatedAt).FirstOrDefault()));
    }
}

public sealed record AssessReceivingInstrumentRepairCommand(
    long ReceivingRecordId, long ReceivingInstrumentId, AssessReceivingInstrumentDto Dto)
    : IRequest<Result<ReceivingRecordDto>>;

public sealed class AssessReceivingInstrumentRepairCommandHandler
    : IRequestHandler<AssessReceivingInstrumentRepairCommand, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _records;
    private readonly IReceivingInstrumentRepository _instruments;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository _users;

    public AssessReceivingInstrumentRepairCommandHandler(
        IReceivingRecordRepository records,
        IReceivingInstrumentRepository instruments,
        ICurrentUserService currentUser,
        IUserRepository users)
    {
        _records = records;
        _instruments = instruments;
        _currentUser = currentUser;
        _users = users;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(AssessReceivingInstrumentRepairCommand request, CancellationToken cancellationToken)
    {
        var record = await _records.GetByIdWithDetailsAsync(request.ReceivingRecordId, cancellationToken);
        if (record is null) return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập kho", 404);
        if (_currentUser.UserId is null)
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);

        var actor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        var role = actor?.Role?.RoleCode?.Trim().ToUpperInvariant();
        var isAdminOrManager = role is "ADMIN" or "WAREHOUSE_MANAGER";

        if (!isAdminOrManager && record.RepairTechnicianId != _currentUser.UserId)
            return Result<ReceivingRecordDto>.Failure("Chỉ Repair Technician được phân công hoặc Admin mới có thể đánh giá", 403);

        if (!record.RepairTechnicianId.HasValue && isAdminOrManager)
        {
            record.RepairTechnicianId = _currentUser.UserId;
        }

        var line = record.Instruments.FirstOrDefault(x => x.ReceivingInstrumentId == request.ReceivingInstrumentId);
        if (line is null) return Result<ReceivingRecordDto>.Failure("Không tìm thấy đàn trong phiếu nhập", 404);
        if (!UsedRepairAssessmentGuard.IsUsed(line))
            return Result<ReceivingRecordDto>.Failure("Chỉ đàn cũ mới cần đánh giá khả năng sửa chữa", 409);

        line.RepairAssessmentStatus = request.Dto.IsRepairable ? "Repairable" : "Unrepairable";
        line.RepairAssessmentNotes = request.Dto.Notes?.Trim();
        line.RepairAssessedBy = _currentUser.UserId;
        line.RepairAssessedAt = DateTime.UtcNow;
        await _instruments.UpdateAsync(line, cancellationToken);

        if (record.Instruments.Where(UsedRepairAssessmentGuard.IsUsed)
            .All(x => x.RepairAssessmentStatus is "Repairable" or "Unrepairable"))
        {
            record.Status = "Inspecting";
            await _records.UpdateAsync(record, cancellationToken);
        }

        var refreshed = await _records.GetByIdWithDetailsAsync(record.ReceivingRecordId, cancellationToken);
        return Result<ReceivingRecordDto>.Success(GetReceivingRecordByIdQueryHandler.MapToDto(refreshed!, refreshed!.Inspections.OrderByDescending(x => x.CreatedAt).FirstOrDefault()));
    }
}

internal static class UsedRepairAssessmentGuard
{
    internal static bool IsUsed(PianoBeauty.Domain.Entities.ReceivingInstrument line) =>
        string.Equals(line.Condition, "Used", StringComparison.OrdinalIgnoreCase)
        || string.Equals(line.Condition, "Old", StringComparison.OrdinalIgnoreCase)
        || string.Equals(line.Condition, "Cũ", StringComparison.OrdinalIgnoreCase);

    internal static string? Validate(PianoBeauty.Domain.Entities.ReceivingRecord record, bool reportingDiscrepancy)
    {
        var used = record.Instruments.Where(IsUsed).ToList();
        if (used.Count == 0) return null;
        if (!record.RepairTechnicianId.HasValue || used.Any(x => x.RepairAssessmentStatus is not ("Repairable" or "Unrepairable")))
            return "Repair Technician phải đánh giá tất cả đàn cũ trước khi tiếp tục";
        if (!reportingDiscrepancy && used.Any(x => x.RepairAssessmentStatus == "Unrepairable"))
            return "Có đàn cũ không thể sửa chữa; vui lòng gửi báo cáo sai lệch đến Business Owner";
        return null;
    }
}
