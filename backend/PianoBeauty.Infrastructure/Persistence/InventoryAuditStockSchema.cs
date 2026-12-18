using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InventoryAuditStockSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS inventory_audit_stock_applications (
          report_id varchar(80) NOT NULL, task_id varchar(80) NOT NULL,
          applied_by bigint NOT NULL, applied_at datetime(6) NOT NULL,
          changes_json longtext NOT NULL,
          PRIMARY KEY(report_id), KEY ix_audit_stock_task(task_id)
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<InventoryAuditStockApplication>(b =>
    {
        b.ToTable("inventory_audit_stock_applications");
        b.HasKey(x => x.ReportId);
        b.Property(x => x.ReportId).HasColumnName("report_id").HasMaxLength(80);
        b.Property(x => x.TaskId).HasColumnName("task_id").HasMaxLength(80);
        b.Property(x => x.AppliedBy).HasColumnName("applied_by");
        b.Property(x => x.AppliedAt).HasColumnName("applied_at");
        b
            .Property(x => x.ChangesJson)
            .HasColumnName("changes_json")
            .HasColumnType("longtext");
        b.HasIndex(x => x.TaskId).HasDatabaseName("ix_audit_stock_task");
    });
    }
}
