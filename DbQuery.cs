using System;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Infrastructure.Persistence;

class Program
{
    static void Main()
    {
        var optionsBuilder = new DbContextOptionsBuilder<PianoBeautyDbContext>();
        optionsBuilder.UseMySql("Server=localhost;Port=3306;Database=pianobeautydb;User=root;Password=root;", new MySqlServerVersion(new Version(8, 0, 31)));
        
        using (var context = new PianoBeautyDbContext(optionsBuilder.Options))
        {
            var types = context.Set<PianoBeauty.Domain.Entities.InstrumentType>().ToList();
            foreach(var t in types) {
                Console.WriteLine($"TypeId: {t.InstrumentTypeId}, Name: {t.TypeName}");
            }
        }
    }
}

