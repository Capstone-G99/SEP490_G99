using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence;

public static class RepairAssignmentSchema
{
    public const string AssignmentsSql = """
        CREATE TABLE IF NOT EXISTS RepairAssignments (
            RepairAssignmentId bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
            Deadline datetime(6) NOT NULL,
            OverdueReason varchar(1000) NULL,
            OverdueRequestedAt datetime(6) NULL,
            OverdueRequestedBy bigint NULL
        ) CHARACTER SET utf8mb4;
        """;

    public const string ItemsSql = """
        CREATE TABLE IF NOT EXISTS RepairAssignmentItems (
            RepairOrderId bigint NOT NULL PRIMARY KEY,
            RepairAssignmentId bigint NOT NULL,
            KEY ix_repair_assignment (RepairAssignmentId),
            CONSTRAINT FK_repair_assignment_item_order FOREIGN KEY (RepairOrderId) REFERENCES RepairOrders (RepairOrderId) ON DELETE CASCADE,
            CONSTRAINT FK_repair_assignment_item_assignment FOREIGN KEY (RepairAssignmentId) REFERENCES RepairAssignments (RepairAssignmentId) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4;
        """;

    internal const string UnassignedColumnQuery = """
        SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_NAME = 'RepairAssignments' AND COLUMN_NAME = 'UnassignedAt'
        """;
    internal const string AddUnassignedColumnSql = "ALTER TABLE RepairAssignments ADD COLUMN UnassignedAt datetime(6) NULL";

    public static async Task EnsureAsync(PianoBeautyDbContext db)
    {
        if (!db.Database.IsRelational())
        {
            return;
        }

        await db.Database.ExecuteSqlRawAsync(AssignmentsSql);
        await db.Database.ExecuteSqlRawAsync(ItemsSql);

        await db.Database.OpenConnectionAsync();
        try
        {
            await using var command = db.Database.GetDbConnection().CreateCommand();
            command.CommandText = UnassignedColumnQuery;
            if (Convert.ToInt64(await command.ExecuteScalarAsync()) == 0)
            {
                await db.Database.ExecuteSqlRawAsync(AddUnassignedColumnSql);
            }
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}
