using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence
{
    public class PianoBeautyDbContext : DbContext
    {
        public PianoBeautyDbContext(DbContextOptions<PianoBeautyDbContext> options)
            : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
        }
    }
}
