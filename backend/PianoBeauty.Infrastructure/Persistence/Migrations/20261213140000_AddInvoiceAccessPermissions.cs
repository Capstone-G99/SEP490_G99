using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261213140000_AddInvoiceAccessPermissions")]
public class AddInvoiceAccessPermissions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT IGNORE INTO Permissions (PermissionCode, PermissionName, Description)
            VALUES ('invoice.read', 'Read invoices', 'View commercial invoices and exchange rates'),
                   ('invoice.manage', 'Manage invoices', 'Import, update and cancel commercial invoices');
            INSERT IGNORE INTO RolePermissions (RoleId, PermissionId)
            SELECT r.RoleId, p.PermissionId FROM Roles r CROSS JOIN Permissions p
            WHERE (r.RoleCode IN ('BUSINESS_OWNER', 'ADMIN') AND p.PermissionCode IN ('invoice.read', 'invoice.manage'))
               OR (r.RoleCode = 'ACCOUNTANT' AND p.PermissionCode = 'invoice.read');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Permission grants may have been customized after deployment; retain them.
    }
}
