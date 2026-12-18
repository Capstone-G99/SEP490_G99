using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OperationalStateSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS operational_states (
          state_key varchar(80) NOT NULL,
          payload_json longtext NOT NULL,
          revision bigint NOT NULL DEFAULT 0,
          updated_at datetime(6) NOT NULL,
          PRIMARY KEY (state_key)
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<OperationalState>(b =>
    {
        b.ToTable("operational_states");
        b.HasKey(x => x.StateKey);
        b.Property(x => x.StateKey).HasColumnName("state_key").HasMaxLength(80);
        b
            .Property(x => x.PayloadJson)
            .HasColumnName("payload_json")
            .HasColumnType("longtext");
        b.Property(x => x.Revision).HasColumnName("revision").IsConcurrencyToken();
        b.Property(x => x.UpdatedAt).HasColumnName("updated_at");
    });
    }
}
