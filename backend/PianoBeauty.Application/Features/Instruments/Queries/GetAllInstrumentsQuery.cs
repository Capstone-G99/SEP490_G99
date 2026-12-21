using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record GetAllInstrumentsQuery(
    long? TypeId = null,
    long? BrandId = null,
    long? ModelId = null,
    string? Status = null,
    string? Condition = null,
    long? LocationId = null,
    string? LocationZone = null,
    string? LocationAisle = null,
    string? Search = null,
    string? Age = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20
) : IRequest<Result<PagedResult<InstrumentDto>>>;

public class GetAllInstrumentsQueryHandler : IRequestHandler<GetAllInstrumentsQuery, Result<PagedResult<InstrumentDto>>>
{
    private readonly IInstrumentRepository _instrumentRepository;

    internal static bool MatchesCondition(Instrument instrument, string requestedCondition)
    {
        static bool Matches(string? value, params string[] labels) =>
            value is not null && labels.Contains(value, StringComparer.OrdinalIgnoreCase);

        if (Matches(requestedCondition, "Damaged", "Hư hỏng", "HU HONG"))
        {
            return Matches(instrument.Condition, "Damaged", "Hư hỏng") || Matches(instrument.Status, "Damaged", "Hư hỏng");
        }

        if (Matches(requestedCondition, "Used", "Cũ", "Đàn cũ", "Đã qua sử dụng"))
        {
            return Matches(instrument.Condition, "Used", "Repaired", "Cũ", "Đã qua sử dụng");
        }

        if (Matches(requestedCondition, "Unrepairable", "Không thể sửa chữa", "KHONG THE SUA CHUA"))
        {
            return Matches(instrument.Condition, "Unrepairable", "Không thể sửa chữa");
        }

        return string.Equals(instrument.Condition, requestedCondition, StringComparison.OrdinalIgnoreCase);
    }

    internal static bool MatchesAge(Instrument instrument, string requestedAge, DateTime now)
    {
        var receivedAt = instrument.ReceivedAt ?? instrument.CreatedAt;
        var days = Math.Max(0, (int)(now.Date - receivedAt.Date).TotalDays);
        var search = requestedAge.Trim().ToLowerInvariant();
        var digits = new string(search.TakeWhile(char.IsDigit).ToArray());
        if (!int.TryParse(digits, out var value))
        {
            return false;
        }

        if (search.Contains("năm") || search.Contains("nam") || search.Contains("year"))
        {
            return days >= 365 && days / 365 == value;
        }

        if (search.Contains("tháng") || search.Contains("thang") || search.Contains("month"))
        {
            return days >= 30 && days < 365 && days / 30 == value;
        }

        if (search.Contains("ngày") || search.Contains("ngay") || search.Contains("day"))
        {
            return days < 30 && days == value;
        }

        return (days >= 365 && days / 365 == value)
            || (days >= 30 && days < 365 && days / 30 == value)
            || (days < 30 && days == value);
    }

    public GetAllInstrumentsQueryHandler(IInstrumentRepository instrumentRepository)
    {
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result<PagedResult<InstrumentDto>>> Handle(GetAllInstrumentsQuery request, CancellationToken cancellationToken)
    {
        var instruments = await _instrumentRepository.GetAllAsync();

        // Apply filters
        if (request.TypeId.HasValue)
        {
            instruments = instruments.Where(i => i.InstrumentTypeId == request.TypeId.Value).ToList();
        }

        if (request.BrandId.HasValue)
        {
            instruments = instruments.Where(i => i.Model.BrandId == request.BrandId.Value).ToList();
        }

        if (request.ModelId.HasValue)
        {
            instruments = instruments.Where(i => i.ModelId == request.ModelId.Value).ToList();
        }

        async Task<HashSet<long>> GetUnconfirmedIds(IEnumerable<Instrument> candidates)
        {
            var ids = candidates.Where(i => i.LocationId == null).Select(i => i.InstrumentId).ToArray();
            if (ids.Length == 0) return [];
            return (await _instrumentRepository.GetAuditUnlocatedIdsAsync(ids, cancellationToken)).ToHashSet();
        }

        HashSet<long>? unconfirmedIds = null;
        if (!string.IsNullOrEmpty(request.Status))
        {
            var reqStatus = request.Status.Trim();
            unconfirmedIds = await GetUnconfirmedIds(instruments);
            var filterMissing = new[] { "Lost", "Bị mất", "BI MAT", "Không tìm thấy" }
                .Contains(reqStatus, StringComparer.OrdinalIgnoreCase);
            if (!filterMissing)
                instruments = instruments.Where(i => !unconfirmedIds.Contains(i.InstrumentId)).ToList();

            if (string.Equals(reqStatus, "Reserved", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(reqStatus, "Chờ xuất", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(reqStatus, "CHO XUAT", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, "Reserved", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Chờ xuất", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else if (filterMissing)
            {
                instruments = instruments
                    .Where(i => unconfirmedIds.Contains(i.InstrumentId) ||
                                string.Equals(i.Status, "Lost", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Bị mất", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else if (string.Equals(reqStatus, "Out-for-repair", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Chờ sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "CHO SUA CHUA", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Chưa sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "CHUA SUA CHUA", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, "Out-for-repair", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Chờ sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Chưa sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                                                     (string.Equals(i.Condition, "Used", StringComparison.OrdinalIgnoreCase) &&
                                                      (string.Equals(i.Status, "Available", StringComparison.OrdinalIgnoreCase) ||
                                                       string.Equals(i.Status, "Có sẵn", StringComparison.OrdinalIgnoreCase) ||
                                                       string.IsNullOrEmpty(i.Status))))
                                                           .ToList();
            }
            else if (string.Equals(reqStatus, "Under-repair", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "In-repair", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Đang sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "DANG SUA CHUA", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, "Under-repair", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "In-repair", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Đang sửa chữa", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else if (string.Equals(reqStatus, "Repaired", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Đã sửa chữa", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "DA SUA CHUA", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, "Repaired", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Đã sửa chữa", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else if (string.Equals(reqStatus, "Available", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Có sẵn", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "CO SAN", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => (string.Equals(i.Status, "Available", StringComparison.OrdinalIgnoreCase) ||
                                                      string.Equals(i.Status, "Có sẵn", StringComparison.OrdinalIgnoreCase)) &&
                                                     !string.Equals(i.Condition, "Used", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else if (string.Equals(reqStatus, "PendingDisposal", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "Chờ thanh lý", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(reqStatus, "CHO THANH LY", StringComparison.OrdinalIgnoreCase))
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, "PendingDisposal", StringComparison.OrdinalIgnoreCase) ||
                                                     string.Equals(i.Status, "Chờ thanh lý", StringComparison.OrdinalIgnoreCase))
                                                         .ToList();
            }
            else
            {
                instruments = instruments
                    .Where(i => string.Equals(i.Status, reqStatus, StringComparison.OrdinalIgnoreCase))
                    .ToList();
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Condition))
        {
            var condition = request.Condition.Trim();
            instruments = instruments.Where(i => MatchesCondition(i, condition)).ToList();
        }

        if (request.LocationId.HasValue)
        {
            instruments = instruments.Where(i => i.LocationId == request.LocationId.Value).ToList();
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(request.LocationZone))
            {
                var zone = request.LocationZone.Trim();
                instruments = instruments
                    .Where(i =>
                    i.Location != null && string.Equals(i.Location.Zone, zone, StringComparison.OrdinalIgnoreCase)
                )
                    .ToList();
            }

            if (!string.IsNullOrWhiteSpace(request.LocationAisle))
            {
                var aisle = request.LocationAisle.Trim();
                instruments = instruments
                    .Where(i =>
                    i.Location != null && string.Equals(i.Location.Aisle, aisle, StringComparison.OrdinalIgnoreCase)
                )
                    .ToList();
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim();
            instruments = instruments
                .Where(i =>
                (!string.IsNullOrEmpty(i.InventoryNumber) && i.InventoryNumber.Contains(search, StringComparison.OrdinalIgnoreCase)) ||
                (!string.IsNullOrEmpty(i.SerialNumber) && i.SerialNumber.Contains(search, StringComparison.OrdinalIgnoreCase)) ||
                (i.Model != null && !string.IsNullOrEmpty(i.Model.ModelName) && i.Model.ModelName.Contains(search, StringComparison.OrdinalIgnoreCase)) ||
                (i.Model?.Brand != null && !string.IsNullOrEmpty(i.Model.Brand.BrandName) && i.Model.Brand.BrandName.Contains(search, StringComparison.OrdinalIgnoreCase))
            )
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(request.Age))
        {
            instruments = instruments
                .Where(i => MatchesAge(i, request.Age, DateTime.UtcNow))
                .ToList();
        }

        var total = instruments.Count;

        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 50 : request.PageSize > 500 ? 500 : request.PageSize;
        var skip = (page - 1) * pageSize;

        bool sortAsc = string.Equals(request.SortOrder, "asc", StringComparison.OrdinalIgnoreCase) ||
                       string.Equals(request.SortBy, "oldest", StringComparison.OrdinalIgnoreCase) ||
                       string.Equals(request.SortBy, "ReceivedDateAsc", StringComparison.OrdinalIgnoreCase);

        var sortedInstruments = sortAsc
            ? instruments.OrderBy(i => i.ReceivedAt ?? i.CreatedAt)
            : instruments.OrderByDescending(i => i.CreatedAt);

        var pagedInstruments = sortedInstruments
            .Skip(skip)
            .Take(pageSize)
            .ToList();

        unconfirmedIds ??= await GetUnconfirmedIds(pagedInstruments);

        var dtos = pagedInstruments
            .Select(i => new InstrumentDto
        {
            InstrumentId = i.InstrumentId,
            InventoryNumber = i.InventoryNumber,
            InstrumentTypeId = i.InstrumentTypeId,
            InstrumentTypeName = i.InstrumentType?.TypeName,
            ModelId = i.ModelId,
            ModelName = i.Model?.ModelName,
            BrandName = i.Model?.Brand?.BrandName,
            SerialNumber = i.SerialNumber,
            Year = i.Year,
            Condition = i.Condition,
            PurchasePrice = i.PurchasePrice,
            CurrentCostPrice = i.CurrentCostPrice,
            SellingPrice = i.SellingPrice,
            GroupSellingPrice = i.GroupSellingPrice,
            SellingPriceOverride = i.SellingPriceOverride,
            Status = i.Status,
            LocationId = i.LocationId,
            LocationUnconfirmedByAudit = unconfirmedIds.Contains(i.InstrumentId),
            LocationCode = i.Location?.LocationCode,
            LocationName = i.Location?.LocationName,
            Notes = i.Notes,
            ReceivedDate = i.ReceivedAt ?? i.CreatedAt,
            CreatedAt = i.CreatedAt,
            UpdatedAt = i.UpdatedAt
        })
            .ToList();

        return Result<PagedResult<InstrumentDto>>.Success(new PagedResult<InstrumentDto>(dtos, total, page, pageSize));
    }
}
