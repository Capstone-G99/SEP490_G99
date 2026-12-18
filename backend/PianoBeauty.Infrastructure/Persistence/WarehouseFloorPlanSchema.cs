using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class WarehouseFloorPlanSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS warehouse_floor_plans (
          id int NOT NULL, revision varchar(32) NOT NULL,
          document_json longtext NOT NULL, updated_at datetime(6) NOT NULL,
          PRIMARY KEY (id)
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<WarehouseFloorPlan>(b =>
    {
        b.ToTable("warehouse_floor_plans");
        b.HasKey(x => x.Id);
        b.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
        b
            .Property(x => x.Revision)
            .HasColumnName("revision")
            .HasMaxLength(32)
            .IsConcurrencyToken();
        b
            .Property(x => x.DocumentJson)
            .HasColumnName("document_json")
            .HasColumnType("longtext");
        b.Property(x => x.UpdatedAt).HasColumnName("updated_at");
    });
    }
}
