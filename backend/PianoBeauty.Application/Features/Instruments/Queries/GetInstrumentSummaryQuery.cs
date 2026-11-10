using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record GetInstrumentSummaryQuery(
    long? TypeId = null,
    long? BrandId = null,
    long? ModelId = null,
    long? LocationId = null,
    string? Search = null
) : IRequest<Result<InstrumentStatsDto>>;

public class GetInstrumentSummaryQueryHandler : IRequestHandler<GetInstrumentSummaryQuery, Result<InstrumentStatsDto>>
{
    private readonly IInstrumentRepository _instrumentRepository;

    public GetInstrumentSummaryQueryHandler(IInstrumentRepository instrumentRepository)
    {
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result<InstrumentStatsDto>> Handle(GetInstrumentSummaryQuery request, CancellationToken cancellationToken)
    {
        var instruments = await _instrumentRepository.GetAllAsync();

        if (request.TypeId.HasValue)
        {
            instruments = instruments.Where(i => i.InstrumentTypeId == request.TypeId.Value).ToList();
        }

        if (request.BrandId.HasValue)
        {
            instruments = instruments.Where(i => i.Model != null && i.Model.BrandId == request.BrandId.Value).ToList();
        }

        if (request.ModelId.HasValue)
        {
            instruments = instruments.Where(i => i.ModelId == request.ModelId.Value).ToList();
        }

        if (request.LocationId.HasValue)
        {
            instruments = instruments.Where(i => i.LocationId == request.LocationId.Value).ToList();
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var s = request.Search.Trim();
            instruments = instruments.Where(i =>
                (!string.IsNullOrEmpty(i.InventoryNumber) && i.InventoryNumber.Contains(s, StringComparison.OrdinalIgnoreCase)) ||
                (!string.IsNullOrEmpty(i.SerialNumber) && i.SerialNumber.Contains(s, StringComparison.OrdinalIgnoreCase)) ||
                (i.Model != null && !string.IsNullOrEmpty(i.Model.ModelName) && i.Model.ModelName.Contains(s, StringComparison.OrdinalIgnoreCase)) ||
                (i.Model?.Brand != null && !string.IsNullOrEmpty(i.Model.Brand.BrandName) && i.Model.Brand.BrandName.Contains(s, StringComparison.OrdinalIgnoreCase))
            ).ToList();
        }

        var total = instruments.Count;

        var available = instruments.Count(i =>
            (string.Equals(i.Status, "Available", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(i.Status, "CÓ SẴN", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(i.Status, "Repaired", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(i.Status, "Đã sửa chữa", StringComparison.OrdinalIgnoreCase)) &&
            !(string.Equals(i.Condition, "Used", StringComparison.OrdinalIgnoreCase) && 
              (string.Equals(i.Status, "Available", StringComparison.OrdinalIgnoreCase) || 
               string.Equals(i.Status, "CÓ SẴN", StringComparison.OrdinalIgnoreCase))));

        var outForRepair = instruments.Count(i =>
            string.Equals(i.Status, "Out-for-repair", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "CHỜ SỬA CHỮA", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Chờ sửa chữa", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "CHƯA SỬA CHỮA", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Đang sửa chữa", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Under-repair", StringComparison.OrdinalIgnoreCase) ||
            (string.Equals(i.Condition, "Used", StringComparison.OrdinalIgnoreCase) &&
             (string.Equals(i.Status, "Available", StringComparison.OrdinalIgnoreCase) ||
              string.Equals(i.Status, "CÓ SẴN", StringComparison.OrdinalIgnoreCase) ||
              string.IsNullOrEmpty(i.Status))));

        var reserved = instruments.Count(i =>
            string.Equals(i.Status, "Reserved", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Chờ xuất", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "CHO XUAT", StringComparison.OrdinalIgnoreCase));

        var lost = instruments.Count(i =>
            string.Equals(i.Status, "Lost", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Bị mất", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "BI MAT", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Condition, "Lost", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Condition, "Bị mất", StringComparison.OrdinalIgnoreCase));

        var damaged = instruments.Count(i =>
            string.Equals(i.Condition, "Damaged", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Condition, "Hư hỏng", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Condition, "HU HONG", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Damaged", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(i.Status, "Hư hỏng", StringComparison.OrdinalIgnoreCase));

        var stats = new InstrumentStatsDto
        {
            Total = total,
            Used = instruments.Count(i => GetAllInstrumentsQueryHandler.MatchesCondition(i, "Used")),
            New = instruments.Count(i => GetAllInstrumentsQueryHandler.MatchesCondition(i, "New")),
            Unrepairable = instruments.Count(i => GetAllInstrumentsQueryHandler.MatchesCondition(i, "Unrepairable")),
            Available = available,
            OutForRepair = outForRepair,
            Reserved = reserved,
            Damaged = damaged,
            Lost = lost
        };

        return Result<InstrumentStatsDto>.Success(stats);
    }
}

