namespace PianoBeauty.Domain;

public static class RoleCodes
{
    public const string BusinessOwner = "BUSINESS_OWNER";
    public const string Admin = "ADMIN";
    public const string SaleStaff = "SALE_STAFF";
    public const string WarehouseStaff = "WAREHOUSE_STAFF";
    public const string RepairTechnician = "REPAIR_TECHNICIAN";

    public static IReadOnlyList<string> All { get; } = Array.AsReadOnly(new[]
    {
        BusinessOwner, Admin, SaleStaff, WarehouseStaff, RepairTechnician
    });

    public static bool IsSupportedForManagement(string? code) => code == "STAFF" || IsSupported(code);

    public static bool IsSupported(string? code)
    {
        return code != null && All.Contains(code);
    }
}
