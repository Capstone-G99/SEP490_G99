using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InventoryAuditTaskSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS inventory_audit_tasks (
          task_id varchar(100) NOT NULL, title varchar(255) NOT NULL,
          staff_id bigint NOT NULL, created_by_id bigint NOT NULL,
          status varchar(32) NOT NULL, deadline datetime(6) NOT NULL,
          created_at datetime(6) NOT NULL, updated_at datetime(6) NOT NULL,
          task_json longtext NOT NULL, reports_json longtext NOT NULL,
          PRIMARY KEY (task_id),
          KEY ix_audit_task_staff_status (staff_id, status),
          KEY ix_audit_task_creator (created_by_id),
          CONSTRAINT FK_inventory_audit_tasks_Users_staff_id FOREIGN KEY (staff_id) REFERENCES Users (UserId) ON DELETE RESTRICT,
          CONSTRAINT FK_inventory_audit_tasks_Users_created_by_id FOREIGN KEY (created_by_id) REFERENCES Users (UserId) ON DELETE RESTRICT
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<InventoryAuditTask>(b =>
    {
        b.ToTable("inventory_audit_tasks");
        b.HasKey(x => x.TaskId);
        b.Property(x => x.TaskId).HasColumnName("task_id").HasMaxLength(100);
        b.Property(x => x.Title).HasColumnName("title").HasMaxLength(255);
        b.Property(x => x.StaffId).HasColumnName("staff_id");
        b.Property(x => x.CreatedById).HasColumnName("created_by_id");
        b.Property(x => x.Status).HasColumnName("status").HasMaxLength(32);
        b.Property(x => x.Deadline).HasColumnName("deadline");
        b.Property(x => x.CreatedAt).HasColumnName("created_at");
        b.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        b
            .Property(x => x.TaskJson)
            .HasColumnName("task_json")
            .HasColumnType("longtext");
        b
            .Property(x => x.ReportsJson)
            .HasColumnName("reports_json")
            .HasColumnType("longtext");
        b.HasIndex(x => new { x.StaffId, x.Status }).HasDatabaseName("ix_audit_task_staff_status");
        b.HasIndex(x => x.CreatedById).HasDatabaseName("ix_audit_task_creator");
        b
            .HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.StaffId)
            .OnDelete(DeleteBehavior.Restrict);
        b
            .HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);
    });
    }
}
