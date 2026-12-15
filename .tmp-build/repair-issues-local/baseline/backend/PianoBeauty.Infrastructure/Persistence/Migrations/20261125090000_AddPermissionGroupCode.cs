using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261125090000_AddPermissionGroupCode")]
public partial class AddPermissionGroupCode : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "PermissionGroups",
            columns: table => new
            {
                PermissionGroupId = table.Column<long>(type: "bigint", nullable: false).Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                GroupCode = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false),
                GroupName = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                Description = table.Column<string>(type: "varchar(300)", maxLength: 300, nullable: true)
            },
            constraints: table => table.PrimaryKey("PK_PermissionGroups", x => x.PermissionGroupId))
            .Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.CreateIndex(name: "IX_PermissionGroups_GroupCode", table: "PermissionGroups", column: "GroupCode", unique: true);
        migrationBuilder.Sql("""
            INSERT INTO PermissionGroups (GroupCode, GroupName, Description) VALUES
            ('masterdata', 'Dữ liệu danh mục', 'Quyền quản lý dữ liệu danh mục'),
            ('inspection', 'Kiểm định', 'Quyền kiểm định'),
            ('inventory', 'Kho và tồn hàng', 'Quyền nghiệp vụ kho'),
            ('permission', 'Quyền hệ thống', 'Quyền quản trị quyền'),
            ('repair', 'Sửa chữa', 'Quyền sửa chữa'),
            ('role', 'Vai trò', 'Quyền quản trị vai trò'),
            ('sparepart', 'Linh kiện', 'Quyền quản lý linh kiện'),
            ('user', 'Người dùng', 'Quyền quản trị người dùng'),
            ('other', 'Khác', 'Các quyền chưa phân loại');
            """);
        migrationBuilder.AddColumn<string>(
            name: "GroupCode",
            table: "Permissions",
            type: "varchar(50)",
            maxLength: 50,
            nullable: true)
            .Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.CreateIndex(name: "IX_Permissions_GroupCode", table: "Permissions", column: "GroupCode");
        migrationBuilder.AddForeignKey(name: "FK_Permissions_PermissionGroups_GroupCode", table: "Permissions", column: "GroupCode", principalTable: "PermissionGroups", principalColumn: "GroupCode", onDelete: ReferentialAction.SetNull);
        migrationBuilder.Sql("""
            UPDATE Permissions
            SET GroupCode = CASE
                WHEN SUBSTRING_INDEX(PermissionCode, '.', 1) IN ('masterdata','inspection','inventory','permission','repair','role','sparepart','user')
                THEN SUBSTRING_INDEX(PermissionCode, '.', 1)
                ELSE 'other'
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(name: "FK_Permissions_PermissionGroups_GroupCode", table: "Permissions");
        migrationBuilder.DropIndex(name: "IX_Permissions_GroupCode", table: "Permissions");
        migrationBuilder.DropColumn(name: "GroupCode", table: "Permissions");
        migrationBuilder.DropTable(name: "PermissionGroups");
    }
}
