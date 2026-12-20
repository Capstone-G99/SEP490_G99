using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting.Internal;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;
using Testcontainers.MySql;

namespace PianoBeauty.Infrastructure.IntegrationTests;

public sealed class ContractPdfMigrationTests
{
    [MySqlIntegrationFact]
    public async Task LegacyPdfRemainsReadableUntilMigrationAndThenOnlyItsPathIsStored()
    {
        MySqlContainer container;
        try
        {
            container = new MySqlBuilder().WithImage("mysql:8.0")
                .WithDatabase("PianoBeautyContractPdfTest").WithUsername("root")
                .WithPassword("contract-pdf-test").Build();
        }
        catch (ArgumentException)
        {
            return; // Docker is unavailable in this test environment.
        }
        await using var mysql = container;
        await mysql.StartAsync();
        var directory = Directory.CreateTempSubdirectory();
        try
        {
            var connection = mysql.GetConnectionString();
            var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
                .UseMySql(connection, ServerVersion.AutoDetect(connection))
                .Options;
            await using var db = new PianoBeautyDbContext(options);
            await db.Database.ExecuteSqlRawAsync("""
                CREATE TABLE sales_contracts (contract_id bigint PRIMARY KEY)
                """);
            await db.Database.ExecuteSqlRawAsync("""
                CREATE TABLE sales_contract_original_pdfs (
                    contract_id bigint PRIMARY KEY, file_name varchar(255) NOT NULL,
                    content_type varchar(100) NOT NULL, content longblob NOT NULL,
                    updated_at datetime(6) NOT NULL,
                    FOREIGN KEY (contract_id) REFERENCES sales_contracts (contract_id) ON DELETE CASCADE)
                """);
            await db.Database.ExecuteSqlRawAsync("INSERT INTO sales_contracts VALUES (1)");
            var bytes = "%PDF-1.7\noriginal bytes"u8.ToArray();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO sales_contract_original_pdfs VALUES
                    (1, 'contract.pdf', 'application/pdf', {bytes}, UTC_TIMESTAMP(6))
                """);
            var files = new ContractPdfStorage(new HostingEnvironment { ContentRootPath = directory.FullName });

            await SalesContractOriginalPdfSchema.EnsureAsync(db, files, migrateLegacyContent: false);
            var old = await db.SalesContractOriginalPdfs.AsNoTracking().SingleAsync();
            old.LegacyContent.Should().Equal(bytes);
            old.StoragePath.Should().BeNull();

            await SalesContractOriginalPdfSchema.EnsureAsync(db, files, migrateLegacyContent: true);
            var migrated = await db.SalesContractOriginalPdfs.AsNoTracking().SingleAsync();
            migrated.LegacyContent.Should().BeNull();
            migrated.FileName.Should().Be("contract.pdf");
            (await File.ReadAllBytesAsync(files.FindPath(1, migrated.StoragePath!)!)).Should().Equal(bytes);

            await SalesContractOriginalPdfSchema.EnsureAsync(db, files, migrateLegacyContent: true);
            var rerun = await db.SalesContractOriginalPdfs.AsNoTracking().SingleAsync();
            rerun.StoragePath.Should().Be(migrated.StoragePath);
            directory.GetFiles("*.pdf", SearchOption.AllDirectories).Should().ContainSingle();
        }
        finally
        {
            directory.Delete(recursive: true);
        }
    }
}
