using System.Text.RegularExpressions;
using PianoBeauty.Domain.Entities;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record UpdateRepairOrderCommand(long Id, UpdateRepairOrderDto Dto)
    : IRequest<Result<RepairOrderDto>>;

public sealed class UpdateRepairOrderCommandHandler
    : IRequestHandler<UpdateRepairOrderCommand, Result<RepairOrderDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IUserRepository _userRepository;
    private readonly IRepairPartRepository _repairPartRepository;
    private readonly IRepairDetailRepository _repairDetailRepository;
    private readonly ISparePartRepository _sparePartRepository;
    private readonly IInstrumentRepository _instrumentRepository;

    public UpdateRepairOrderCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IUserRepository userRepository,
        IRepairPartRepository repairPartRepository,
        IRepairDetailRepository repairDetailRepository,
        ISparePartRepository sparePartRepository,
        IInstrumentRepository instrumentRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _userRepository = userRepository;
        _repairPartRepository = repairPartRepository;
        _repairDetailRepository = repairDetailRepository;
        _sparePartRepository = sparePartRepository;
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result<RepairOrderDto>> Handle(
        UpdateRepairOrderCommand request,
        CancellationToken cancellationToken)
    {
        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairOrderDto>.Failure("Không tìm thấy repair order", 404);
        }

        var technician = await _userRepository.GetByIdAsync(
            request.Dto.TechnicianId,
            cancellationToken);
        if (technician is null || !technician.IsActive)
        {
            return Result<RepairOrderDto>.Failure(
                "Không tìm thấy technician",
                404);
        }

        var nextStatus = request.Dto.Status.Trim().ToUpperInvariant();
        if (nextStatus == "COMPLETED")
        {
            return Result<RepairOrderDto>.Failure(
                "Hãy dùng POST /api/v1/repair-orders/{id}/complete để hoàn tất repair",
                409);
        }

        var directNoRepairReview = false;
        if (string.Equals(repairOrder.Status, "PENDING", StringComparison.OrdinalIgnoreCase)
            && nextStatus == "PENDING_REVIEW")
        {
            var submittedDetails = await _repairDetailRepository.GetAllAsync(
                repairOrderId: request.Id,
                cancellationToken: cancellationToken);
            var latestSubmittedDetail = submittedDetails
                .OrderByDescending(detail => detail.RepairDetailId)
                .FirstOrDefault();
            directNoRepairReview = string.Equals(
                latestSubmittedDetail?.RepairType,
                "INSPECTION_PASS",
                StringComparison.OrdinalIgnoreCase);
        }

        if (!directNoRepairReview && !RepairRules.CanTransition(repairOrder.Status, nextStatus))
        {
            return Result<RepairOrderDto>.Failure(
                $"Không thể chuyển repair order từ {repairOrder.Status} sang {nextStatus}",
                409);
        }

        if (nextStatus == "INSPECTING")
        {
            repairOrder.IsMaterialsIssued = false;
        }

        if (nextStatus == "PENDING_REVIEW")
        {
            var details = (await _repairDetailRepository.GetAllAsync(repairOrderId: request.Id, cancellationToken: cancellationToken)).ToList();
            var activeDetail = details.OrderByDescending(d => d.RepairDetailId).FirstOrDefault();
            if (activeDetail != null && activeDetail.Status != "PENDING_REVIEW")
            {
                activeDetail.Status = "PENDING_REVIEW";
                await _repairDetailRepository.UpdateAsync(activeDetail, cancellationToken);
            }
        }

        if (nextStatus == "APPROVED")
        {
            var details = (await _repairDetailRepository.GetAllAsync(repairOrderId: request.Id, cancellationToken: cancellationToken)).ToList();
            var activeDetail = details
                .Where(d => d.Status is "PENDING" or "INSPECTING")
                .OrderByDescending(d => d.RepairDetailId)
                .FirstOrDefault()
                               ?? details.OrderByDescending(d => d.RepairDetailId).FirstOrDefault();

            if (activeDetail != null)
            {
                var parts = await _repairPartRepository.GetAllAsync(repairDetailId: activeDetail.RepairDetailId, cancellationToken: cancellationToken);
                var allSpareParts = (await _sparePartRepository.GetAllAsync(cancellationToken: cancellationToken)).ToList();
                foreach (var group in parts.Where(p => p.SparePartId.HasValue).GroupBy(p => p.SparePartId!.Value))
                {
                    var sp = allSpareParts.FirstOrDefault(s => s.SparePartId == group.Key)
                             ?? await _sparePartRepository.GetByIdAsync(group.Key, cancellationToken);
                    if (sp == null)
                    {
                        return Result<RepairOrderDto>.Failure("Linh kiện trong báo cáo không còn tồn tại.", 400);
                    }

                    var required = group.Sum(p => p.Quantity);

                    var baseCode = GetBaseCode(sp.PartCode, sp.Description);
                    var cleanName = GetCleanName(sp.PartName);
                    var matchingParts = allSpareParts
                        .Where(s => s.SparePartId == sp.SparePartId ||
                                    (!string.IsNullOrEmpty(baseCode) && GetBaseCode(s.PartCode, s.Description) == baseCode) ||
                                    (!string.IsNullOrEmpty(cleanName) && GetCleanName(s.PartName) == cleanName))
                        .ToList();

                    var totalAvailable = matchingParts.Sum(s => s.StockQuantity);

                    if (totalAvailable < required)
                    {
                        var reqFormatted = required == decimal.Truncate(required)
                            ? ((long)required).ToString()
                            : required.ToString("0.##");
                        return Result<RepairOrderDto>.Failure(
                            $"Linh kiện '{sp.PartName}' không đủ tồn kho (cần {reqFormatted}, hiện có {totalAvailable}). Không thể duyệt đơn.",
                            400);
                    }
                }

                if (activeDetail.Status != "APPROVED")
                {
                    activeDetail.Status = "APPROVED";
                    await _repairDetailRepository.UpdateAsync(activeDetail, cancellationToken);
                }
            }
        }

        var startDate = request.Dto.StartDate ?? repairOrder.StartDate;
        var completionDate = request.Dto.CompletionDate ?? repairOrder.CompletionDate;

        if (nextStatus == "IN_PROGRESS" && !startDate.HasValue)
        {
            startDate = DateTime.UtcNow;
        }

        var hasReworkRequest = repairOrder.HasReworkRequest()
            || (repairOrder.Status == "PENDING_QA" && nextStatus == "INSPECTING");
        repairOrder.TechnicianId = request.Dto.TechnicianId;
        repairOrder.Status = nextStatus;
        repairOrder.StartDate = startDate;
        repairOrder.CompletionDate = completionDate; // Used as Deadline if APPROVED
        var cancellationMarkers = new[] { RepairCancellation.CancelledMarker, RepairCancellation.ContinueMarker }
            .Where(marker => repairOrder.Notes?.Contains(marker, StringComparison.Ordinal) == true)
            .Concat(Regex
                .Matches(repairOrder.Notes ?? "", @"\[AFTER_SALES_RETURN:\d+\]")
                .Select(match => match.Value))
                .ToList();
        repairOrder.Notes = request.Dto.Notes?.Trim() ?? repairOrder.Notes;
        foreach (var marker in cancellationMarkers)
        {
            if (repairOrder.Notes?.Contains(marker, StringComparison.Ordinal) != true)
            {
                repairOrder.Notes = $"{repairOrder.Notes}\n{marker}";
            }
        }

        if (hasReworkRequest && !repairOrder.HasReworkRequest())
        {
            repairOrder.Notes = $"{repairOrder.Notes}\n{RepairOrder.ReworkRequestMarker}".Trim();
        }

        if (nextStatus == "NOT_FOUND" && repairOrder.Notes?.Contains("[KHÔNG TÌM THẤY ĐÀN]", StringComparison.Ordinal) != true)
        {
            repairOrder.Notes = (string.IsNullOrWhiteSpace(repairOrder.Notes) ? "" : repairOrder.Notes + "\n")
                + "[KHÔNG TÌM THẤY ĐÀN] Kỹ thuật viên không tìm thấy đàn tại vị trí lưu trữ để bắt đầu kiểm định.";
        }

        await _repairOrderRepository.UpdateAsync(repairOrder, cancellationToken);

        var updated = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);

        return Result<RepairOrderDto>.Success(RepairMappings.ToOrderDto(updated!));
    }
    private static string GetBaseCode(string? partCode, string? description)
    {
        if (!string.IsNullOrWhiteSpace(description))
        {
            var match = Regex.Match(
                description,
                @"Mã linh kiện gốc:\s*([^|\r\n]+)",
                RegexOptions.IgnoreCase);
            if (match.Success)
            {
                return match.Groups[1].Value.Trim().ToLowerInvariant();
            }
        }

        if (!string.IsNullOrWhiteSpace(partCode))
        {
            var code = partCode.Trim();
            var dashIdx = code.LastIndexOf('-');
            if (dashIdx > 0)
            {
                return code.Substring(0, dashIdx).Trim().ToLowerInvariant();
            }

            return code.ToLowerInvariant();
        }

        return string.Empty;
    }

    private static string GetCleanName(string? partName)
    {
        if (string.IsNullOrWhiteSpace(partName))
        {
            return string.Empty;
        }

        return Regex.Replace(
                    partName,
                    @"\s*\([^)]*\)\s*$",
                    string.Empty).Trim().ToLowerInvariant();
    }
}


public sealed class UpdateRepairOrderCommandValidator
    : AbstractValidator<UpdateRepairOrderCommand>
{
    public UpdateRepairOrderCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID khA'ng hp l");

        RuleFor(request => request.Dto.TechnicianId)
            .GreaterThan(0).WithMessage("Technician khA'ng hp l");

        RuleFor(request => request.Dto.Status)
            .Must(RepairRules.IsValidStatus)
            .WithMessage("Status khA'ng hp l");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(65535).WithMessage("Ghi chú không được vượt quá 65535 ký tự");
    }
}
