using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261125093000_AddSalesContractPermissions")]
public partial class AddSalesContractPermissions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO Permissions (PermissionCode, PermissionName, Description, GroupCode)
            SELECT 'sales-contract.read', 'Xem hợp đồng mua bán', 'Xem danh sách và chi tiết Sales Contract', 'other'
            WHERE NOT EXISTS (SELECT 1 FROM Permissions WHERE PermissionCode = 'sales-contract.read');

            INSERT INTO Permissions (PermissionCode, PermissionName, Description, GroupCode)
            SELECT 'sales-contract.manage', 'Quản lý hợp đồng mua bán', 'Tạo, cập nhật và xóa Sales Contract', 'other'
            WHERE NOT EXISTS (SELECT 1 FROM Permissions WHERE PermissionCode = 'sales-contract.manage');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DELETE rp FROM RolePermissions rp
            INNER JOIN Permissions p ON p.PermissionId = rp.PermissionId
            WHERE p.PermissionCode IN ('sales-contract.read', 'sales-contract.manage');
            DELETE FROM Permissions WHERE PermissionCode IN ('sales-contract.read', 'sales-contract.manage');
            """);
    }
}
