namespace PianoBeauty.Application.Common.Security;

public static class PermissionCodes
{
    public const string PolicyPrefix = "Permission:";
    public const string MasterDataRead = "master-data.read";
    public const string MasterDataWrite = "master-data.write";
    public const string InventoryRead = "inventory.read";
    public const string InventoryWrite = "inventory.write";
    public const string InspectionRead = "inspection.read";
    public const string InspectionWrite = "inspection.write";

    public static readonly IReadOnlyCollection<string> All =
    [
        MasterDataRead,
        MasterDataWrite,
        InventoryRead,
        InventoryWrite,
        InspectionRead,
        InspectionWrite
    ];
}
