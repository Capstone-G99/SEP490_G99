using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OrderHandoverAccessorySchema
{
    public static async Task EnsureAsync(PianoBeautyDbContext db, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
        {
            return;
        }

        var connection = db.Database.GetDbConnection();
        if (connection.State != System.Data.ConnectionState.Open)
        {
            await connection.OpenAsync(cancellationToken);
        }

        await using (var tableCheck = connection.CreateCommand())
        {
            tableCheck.CommandText = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'orderhandoveritems'";
            if (Convert.ToInt64(await tableCheck.ExecuteScalarAsync(cancellationToken)) == 0)
            {
                return;
            }
        }

        await db.Database.ExecuteSqlRawAsync("ALTER TABLE orderhandoveritems MODIFY COLUMN InstrumentId BIGINT NULL", cancellationToken);
        foreach (var (name, sql) in new[]
        {
            ("AccessoryId", "ALTER TABLE orderhandoveritems ADD COLUMN AccessoryId BIGINT NULL"),
            ("Quantity", "ALTER TABLE orderhandoveritems ADD COLUMN Quantity INT NOT NULL DEFAULT 1")
        })
        {
            await using var command = connection.CreateCommand();
            command.CommandText = $"SHOW COLUMNS FROM orderhandoveritems LIKE '{name}'";
            if (await command.ExecuteScalarAsync(cancellationToken) is null)
            {
                await using var alter = connection.CreateCommand();
                alter.CommandText = sql;
                await alter.ExecuteNonQueryAsync(cancellationToken);
            }
        }
    }
}
