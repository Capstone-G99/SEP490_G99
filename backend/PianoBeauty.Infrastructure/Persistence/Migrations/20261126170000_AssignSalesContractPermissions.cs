using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261126170000_AssignSalesContractPermissions")]
public partial class AssignSalesContractPermissions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO RolePermissions (RoleId, PermissionId)
            SELECT r.RoleId, p.PermissionId
            FROM Roles r
            CROSS JOIN Permissions p
            WHERE r.RoleCode IN ('ADMIN', 'BUSINESS_OWNER')
              AND p.PermissionCode IN ('sales-contract.read', 'sales-contract.manage')
              AND NOT EXISTS (
                  SELECT 1
                  FROM RolePermissions rp
                  WHERE rp.RoleId = r.RoleId AND rp.PermissionId = p.PermissionId
              );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DELETE rp
            FROM RolePermissions rp
            INNER JOIN Roles r ON r.RoleId = rp.RoleId
            INNER JOIN Permissions p ON p.PermissionId = rp.PermissionId
            WHERE r.RoleCode IN ('ADMIN', 'BUSINESS_OWNER')
              AND p.PermissionCode IN ('sales-contract.read', 'sales-contract.manage');
            """);
    }
}
