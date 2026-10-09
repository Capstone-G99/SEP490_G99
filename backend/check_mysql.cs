using System;
using System.Threading.Tasks;
using MySqlConnector;

class Program
{
    static async Task Main()
    {
        var conn = "Server=localhost;Port=3306;Database=PianoBeautyDb;Uid=root;Pwd=1234;";
        try
        {
            await using var c = new MySqlConnection(conn);
            await c.OpenAsync();
            Console.WriteLine("CONNECTED");
            await using var cmd = new MySqlCommand("SHOW DATABASES", c);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync()) Console.WriteLine("  DB: " + r.GetString(0));
        }
        catch (Exception ex)
        {
            Console.WriteLine("FAIL: " + ex.Message);
        }
    }
}
