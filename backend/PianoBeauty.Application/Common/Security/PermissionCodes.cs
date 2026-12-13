namespace PianoBeauty.Application.Common.Security;

public static class PermissionCodes
{
    public const string PolicyPrefix = "Permission:";
    public const string MasterDataRead = "master-data.read";
    public const string MasterDataWrite = "master-data.write";
    public const string InventoryRead = "inventory.read";
    public const string InventoryWrite = "inventory.write";
    public const string InventoryAdjustApprove = "inventory.adjustment.approve";

    public const string InspectionRead = "inspection.read";
    public const string InspectionWrite = "inspection.write";
    public const string RepairRead = "repair.read";
    public const string RepairWrite = "repair.write";
    public const string RepairComplete = "repair.complete";
    public const string UserManage = "user.manage";
    public const string RoleManage = "role.manage";
    public const string PermissionManage = "permission.manage";
    public const string SparePartNoteManage = "spare-part-note.manage";
    public const string SalesContractRead = "sales-contract.read";
    public const string SalesContractManage = "sales-contract.manage";
    public const string InvoiceRead = "invoice.read";
    public const string InvoiceManage = "invoice.manage";
    public const string ReportRead = "report.read";

    public static readonly IReadOnlyCollection<string> All =
    [
        MasterDataRead,
        MasterDataWrite,
        InventoryRead,
        InventoryWrite,
        InventoryAdjustApprove,
        InspectionRead,
        InspectionWrite,
        RepairRead,
        RepairWrite,
        RepairComplete,
        UserManage,
        RoleManage,
        PermissionManage,
        SparePartNoteManage,
        SalesContractRead,
        SalesContractManage,
        InvoiceRead,
        InvoiceManage,
        ReportRead
    ];
}
