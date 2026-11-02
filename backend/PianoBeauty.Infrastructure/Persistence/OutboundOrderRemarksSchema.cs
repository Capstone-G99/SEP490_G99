using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OutboundOrderRemarksSchema
{
    public static async Task EnsureAsync(PianoBeautyDbContext db, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational()) return;
        var connection = db.Database.GetDbConnection();
        var openedHere = connection.State != System.Data.ConnectionState.Open;
        if (openedHere) await connection.OpenAsync(cancellationToken);
        try
        {
            string? columnType = null;
            await using (var command = connection.CreateCommand())
            {
                command.CommandText = "SHOW COLUMNS FROM outboundorders LIKE 'Remarks'";
                await using var reader = await command.ExecuteReaderAsync(cancellationToken);
                if (await reader.ReadAsync(cancellationToken)) columnType = reader.GetString(1);
            }

            // Widen existing databases too; changing the EF mapping alone does
            // not change a column that has already been created.
            if (columnType != null && !columnType.Equals("longtext", StringComparison.OrdinalIgnoreCase))
            {
                await using var alter = connection.CreateCommand();
                alter.CommandText = "ALTER TABLE outboundorders MODIFY COLUMN Remarks LONGTEXT NULL";
                await alter.ExecuteNonQueryAsync(cancellationToken);
            }
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }
    }
}
