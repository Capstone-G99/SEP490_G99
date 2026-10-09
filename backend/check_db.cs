using System;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;

class Program {
    static void Main() {
        var optionsBuilder = new DbContextOptionsBuilder<PianoBeautyDbContext>();
        optionsBuilder.UseMySql("Server=localhost;Database=pianobeautydb;User=root;Password=root;", ServerVersion.AutoDetect("Server=localhost;Database=pianobeautydb;User=root;Password=root;"));
        using var context = new PianoBeautyDbContext(optionsBuilder.Options);
        
        var types = context.InstrumentTypes.ToList();
        Console.WriteLine("Types: " + string.Join(", ", types.Select(t => t.InstrumentTypeId + ":" + t.TypeName)));
        
        var models = context.InstrumentModels.ToList();
        Console.WriteLine("Models: " + string.Join(", ", models.Select(m => m.ModelId + ":" + m.InstrumentTypeId)));
    }
}

