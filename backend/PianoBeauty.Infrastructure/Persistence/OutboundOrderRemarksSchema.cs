using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OutboundOrderWorkflowDataSchema
{
    public static async Task EnsureAsync(PianoBeautyDbContext db, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
        {
            return;
        }

        var connection = db.Database.GetDbConnection();
        var openedHere = connection.State != System.Data.ConnectionState.Open;
        if (openedHere)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var hasWorkflowData = false;
            await using (var command = connection.CreateCommand())
            {
                command.CommandText = "SHOW COLUMNS FROM `OutboundOrders` LIKE 'WorkflowData'";
                await using var reader = await command.ExecuteReaderAsync(cancellationToken);
                hasWorkflowData = await reader.ReadAsync(cancellationToken);
            }

            if (!hasWorkflowData)
            {
                await using var add = connection.CreateCommand();
                add.CommandText = "ALTER TABLE `OutboundOrders` ADD COLUMN `WorkflowData` LONGTEXT NULL";
                await add.ExecuteNonQueryAsync(cancellationToken);
            }

            var hasLegacyRemarks = false;
            await using (var command = connection.CreateCommand())
            {
                command.CommandText = "SHOW COLUMNS FROM `OutboundOrders` LIKE 'Remarks'";
                await using var reader = await command.ExecuteReaderAsync(cancellationToken);
                hasLegacyRemarks = await reader.ReadAsync(cancellationToken);
            }

            if (hasLegacyRemarks)
            {
                await using var migrate = connection.CreateCommand();
                migrate.CommandText = "UPDATE `OutboundOrders` SET `WorkflowData` = `Remarks` WHERE `WorkflowData` IS NULL";
                await migrate.ExecuteNonQueryAsync(cancellationToken);

                await using var drop = connection.CreateCommand();
                drop.CommandText = "ALTER TABLE `OutboundOrders` DROP COLUMN `Remarks`";
                await drop.ExecuteNonQueryAsync(cancellationToken);
            }
        }
        finally
        {
            if (openedHere)
            {
                await connection.CloseAsync();
            }
        }
    }
}
