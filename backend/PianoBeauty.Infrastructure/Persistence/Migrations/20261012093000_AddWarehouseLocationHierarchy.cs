using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PianoBeauty.Infrastructure.Persistence;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261012093000_AddWarehouseLocationHierarchy")]
public partial class AddWarehouseLocationHierarchy : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "StorageType", table: "WarehouseLocations", type: "varchar(20)", maxLength: 20, nullable: false, defaultValue: "Instrument").Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<string>(name: "ZoneCode", table: "WarehouseLocations", type: "varchar(10)", maxLength: 10, nullable: false, defaultValue: "LEGACY").Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<string>(name: "AisleCode", table: "WarehouseLocations", type: "varchar(10)", maxLength: 10, nullable: false, defaultValue: "00").Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<string>(name: "RackCode", table: "WarehouseLocations", type: "varchar(10)", maxLength: 10, nullable: true).Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<string>(name: "BinCode", table: "WarehouseLocations", type: "varchar(10)", maxLength: 10, nullable: true).Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.CreateIndex(name: "IX_WarehouseLocations_WarehouseId_StorageType_ZoneCode_AisleCode_RackCode_BinCode", table: "WarehouseLocations", columns: new[] { "WarehouseId", "StorageType", "ZoneCode", "AisleCode", "RackCode", "BinCode" }, unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "IX_WarehouseLocations_WarehouseId_StorageType_ZoneCode_AisleCode_RackCode_BinCode", table: "WarehouseLocations");
        migrationBuilder.DropColumn(name: "StorageType", table: "WarehouseLocations");
        migrationBuilder.DropColumn(name: "ZoneCode", table: "WarehouseLocations");
        migrationBuilder.DropColumn(name: "AisleCode", table: "WarehouseLocations");
        migrationBuilder.DropColumn(name: "RackCode", table: "WarehouseLocations");
        migrationBuilder.DropColumn(name: "BinCode", table: "WarehouseLocations");
    }
}
