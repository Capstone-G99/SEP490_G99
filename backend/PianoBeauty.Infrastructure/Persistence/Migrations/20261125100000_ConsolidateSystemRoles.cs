using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261125100000_ConsolidateSystemRoles")]
public partial class ConsolidateSystemRoles : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            UPDATE Users u
            INNER JOIN Roles oldRole ON oldRole.RoleId = u.RoleId
            INNER JOIN Roles warehouseStaffRole ON warehouseStaffRole.RoleCode = 'WAREHOUSE_STAFF'
            SET u.RoleId = warehouseStaffRole.RoleId
            WHERE oldRole.RoleCode NOT IN ('ADMIN', 'BUSINESS_OWNER', 'WAREHOUSE_STAFF', 'SALE_STAFF', 'REPAIR_TECHNICIAN');

            DELETE rp FROM RolePermissions rp
            INNER JOIN Roles r ON r.RoleId = rp.RoleId
            WHERE r.RoleCode NOT IN ('ADMIN', 'BUSINESS_OWNER', 'WAREHOUSE_STAFF', 'SALE_STAFF', 'REPAIR_TECHNICIAN');

            DELETE FROM Roles
            WHERE RoleCode NOT IN ('ADMIN', 'BUSINESS_OWNER', 'WAREHOUSE_STAFF', 'SALE_STAFF', 'REPAIR_TECHNICIAN');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Deleted roles and their assignments cannot be reconstructed safely.
    }
}
