using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

/// <summary>
/// Synchronizes the current EF model with tables that were already removed by
/// migrations 20261114153659 and 20261115000100.
/// </summary>
public partial class RemoveObsoletePurchasePlanningModel : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Database objects were removed by the migrations documented above.
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Removed purchase-planning data cannot be reconstructed.
    }
}
