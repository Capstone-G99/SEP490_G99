using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class AccessoryCodeAllocator
{
    public const string TemporaryPrefix = "AUTO-PK-";

    public static async Task AssignAsync(PianoBeautyDbContext db, Accessory accessory, CancellationToken ct)
    {
        var sequence = accessory.AccessoryId;
        var code = $"PK-{sequence:D4}";
        while (await db.Accessories.AnyAsync(existing => existing.AccessoryId != accessory.AccessoryId
            && existing.AccessoryCode == code, ct))
        {
            code = $"PK-{++sequence:D4}";
        }

        accessory.AccessoryCode = code;
    }
}
