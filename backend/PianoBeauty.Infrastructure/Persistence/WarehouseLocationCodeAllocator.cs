using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class WarehouseLocationCodeAllocator
{
    public static string Temporary(string prefix)
    {
        return $"AUTO-{prefix}-{Guid.NewGuid():N}";
    }

    public static async Task AssignAsync(
        PianoBeautyDbContext db,
        IEnumerable<WarehouseLocation> locations,
        CancellationToken ct = default)
    {
        var reserved = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var location in locations)
        {
            var prefix = location.LocationCode.Split('-')[1];
            var number = location.LocationId;
            string code;
            do
            {
                code = $"{prefix}-{number++:0000}";
            }
            while (reserved.Contains(code) || await db.WarehouseLocations.AnyAsync(existing => existing.LocationCode == code, ct));
            location.LocationCode = code;
            reserved.Add(code);
        }
    }
}
