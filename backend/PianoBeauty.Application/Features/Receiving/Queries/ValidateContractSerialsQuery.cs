using System.Text.Json;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record ContractSerialLine(int LineNo, string? SerialNo);
public sealed record ContractSerialConflict(
    int LineNo,
    string SerialNo,
    string Code,
    string Message);
public sealed record ValidateContractSerialsQuery(IReadOnlyList<ContractSerialLine> Lines)
    : IRequest<IReadOnlyList<ContractSerialConflict>>;

public sealed class ValidateContractSerialsQueryHandler(IInstrumentRepository instruments)
    : IRequestHandler<ValidateContractSerialsQuery, IReadOnlyList<ContractSerialConflict>>
{
    public Task<IReadOnlyList<ContractSerialConflict>> Handle(ValidateContractSerialsQuery request, CancellationToken ct)
    {
        return ContractSerialValidation.CheckAsync(instruments, request.Lines, ct);
    }
}

public sealed class ContractSerialConflictResult(IReadOnlyList<ContractSerialConflict> conflicts)
    : Result<SalesContractDto>(false, null, "Hợp đồng có serial bị trùng. Vui lòng kiểm tra các dòng được đánh dấu.", 409)
{
    public IReadOnlyList<ContractSerialConflict> Conflicts { get; } = conflicts;
}

internal static class ContractSerialValidation
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private sealed record Item(
        bool? IsPiano,
        string? Category,
        string? UsedInstrument,
        string? SerialNo,
        string? Serial);

    public static IReadOnlyList<ContractSerialLine> ReadLines(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return [];
        }

        var items = JsonSerializer.Deserialize<List<Item?>>(json, JsonOptions) ?? throw new JsonException();
        return items
            .Select((item, index) =>
            {
                if (item is null)
                {
                    throw new JsonException();
                }

                var type = item.Category?.Trim().ToUpperInvariant();
                var name = item.UsedInstrument?.ToUpperInvariant() ?? "";
                var isAccessory = type is "ACCESSORY" or "PHU_KIEN" or "SPARE_PART" or "LINH_KIEN" or "COMPONENT"
                    || (type is not ("PIANO" or "INSTRUMENT") &&
                        new[] { "BENCH", "GHẾ", "ACCESSORY", "PHỤ KIỆN", "SPARE PART", "LINH KIỆN" }.Any(name.Contains));
                var isPiano = item.IsPiano ?? !isAccessory;
                return new ContractSerialLine(index + 1, isPiano ? item.SerialNo ?? item.Serial : null);
            })
            .ToArray();
    }

    public static async Task<IReadOnlyList<ContractSerialConflict>> CheckAsync(
        IInstrumentRepository instruments,
            IReadOnlyList<ContractSerialLine> lines,
            CancellationToken ct)
    {
        var groups = lines
            .Where(line => !string.IsNullOrWhiteSpace(line.SerialNo))
            .GroupBy(line => line.SerialNo!.Trim(), StringComparer.OrdinalIgnoreCase)
                .ToArray();
        if (groups.Length == 0)
        {
            return [];
        }

        var existing = await instruments.FindExistingSerialNumbersAsync(groups.Select(group => group.Key), cancellationToken: ct);
        var stock = existing
            .Select(serial => serial.Trim())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var conflicts = new List<ContractSerialConflict>();
        foreach (var group in groups)
        {
            var duplicate = group.Count() > 1;
            foreach (var line in group)
            {
                var serial = line.SerialNo!.Trim();
                if (stock.Contains(serial))
                {
                    conflicts.Add(new(line.LineNo, serial, "SERIAL_ALREADY_IN_STOCK", $"Serial {serial} đã tồn tại trong kho."));
                }

                if (duplicate)
                {
                    conflicts.Add(new(line.LineNo, serial, "SERIAL_DUPLICATED_IN_CONTRACT", $"Serial {serial} bị lặp trong hợp đồng."));
                }
            }
        }
        return conflicts.OrderBy(conflict => conflict.LineNo).ToArray();
    }
}
