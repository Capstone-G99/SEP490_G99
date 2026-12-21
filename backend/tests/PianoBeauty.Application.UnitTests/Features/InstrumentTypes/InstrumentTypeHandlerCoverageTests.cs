using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.InstrumentTypes.Commands;
using PianoBeauty.Application.Features.InstrumentTypes.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.InstrumentTypes;

public sealed class InstrumentTypeHandlerCoverageTests
{
    [Theory]
    [InlineData(false, 201)]
    [InlineData(true, 409)]
    public async Task Create_RejectsDuplicateOrPersistsActiveInstrumentType(bool duplicate, int expected)
    {
        var repository = new Mock<IInstrumentTypeRepository>();
        repository.Setup(x => x.ExistsByNameAsync("Yamaha", null)).ReturnsAsync(duplicate);
        repository.Setup(x => x.AddAsync(It.IsAny<InstrumentType>())).ReturnsAsync((InstrumentType b) => { b.InstrumentTypeId = 8; return b; });
        var result = await new CreateInstrumentTypeCommandHandler(repository.Object)
            .Handle(new(new() { TypeName = "Yamaha", Description = "Japan" }));
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.AddAsync(It.Is<InstrumentType>(b => b.TypeName == "Yamaha" && b.IsActive && b.Description == "Japan")),
            Times.Exactly(duplicate ? 0 : 1));
        if (!duplicate)
        {
            result.Data!.InstrumentTypeId.Should().Be(8);
            result.Data.IsActive.Should().BeTrue();
        }
    }

    [Theory]
    [InlineData(false, false, 404)]
    [InlineData(true, true, 409)]
    [InlineData(true, false, 200)]
    public async Task Update_ChecksExistenceAndDuplicateBeforeWriting(bool exists, bool duplicate, int expected)
    {
        var repository = new Mock<IInstrumentTypeRepository>();
        var brand = new InstrumentType { InstrumentTypeId = 8, TypeName = "Old", IsActive = true };
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? brand : null);
        repository.Setup(x => x.ExistsByNameAsync("New", 8)).ReturnsAsync(duplicate);
        var result = await new UpdateInstrumentTypeCommandHandler(repository.Object)
            .Handle(new(8, new() { TypeName = "New", Description = "Updated", IsActive = false }));
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.UpdateAsync(brand), Times.Exactly(expected == 200 ? 1 : 0));
        brand.TypeName.Should().Be(expected == 200 ? "New" : "Old");
        if (expected == 200)
        {
            result.Data!.Description.Should().Be("Updated");
            result.Data.IsActive.Should().BeFalse();
        }
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 204)]
    public async Task Delete_ArchivesExistingInstrumentType(bool exists, int expected)
    {
        var repository = new Mock<IInstrumentTypeRepository>();
        var brand = new InstrumentType { InstrumentTypeId = 8, IsActive = true };
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? brand : null);
        var result = await new DeleteInstrumentTypeCommandHandler(repository.Object).Handle(new(8));
        result.StatusCode.Should().Be(expected);
        brand.IsActive.Should().Be(!exists);
        repository.Verify(x => x.UpdateAsync(brand), Times.Exactly(exists ? 1 : 0));
    }

    [Theory]
    [InlineData(null, 2)]
    [InlineData(true, 1)]
    [InlineData(false, 1)]
    public async Task List_FiltersActiveStateAndMapsIdentity(bool? active, int count)
    {
        var repository = new Mock<IInstrumentTypeRepository>();
        repository.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<InstrumentType> {
            new() { InstrumentTypeId = 1, TypeName = "Active", IsActive = true },
            new() { InstrumentTypeId = 2, TypeName = "Archived", IsActive = false } });
        var result = await new GetAllInstrumentTypesQueryHandler(repository.Object).Handle(new(active));
        result.StatusCode.Should().Be(200);
        result.Data.Should().HaveCount(count);
        if (active.HasValue) result.Data.Should().OnlyContain(x => x.IsActive == active);
        result.Data!.Select(x => x.InstrumentTypeId).Should().OnlyContain(x => x == 1 || x == 2);
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 200)]
    public async Task Detail_ReturnsModelCountOr404(bool exists, int expected)
    {
        var repository = new Mock<IInstrumentTypeRepository>();
        var models = new Mock<IInstrumentModelRepository>();
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? new InstrumentType { InstrumentTypeId = 8, TypeName = "Yamaha" } : null);
        models.Setup(x => x.GetByTypeIdAsync(8)).ReturnsAsync(new List<InstrumentModel> { new(), new() });
        var result = await new GetInstrumentTypeByIdQueryHandler(repository.Object, models.Object).Handle(new(8), default);
        result.StatusCode.Should().Be(expected);
        models.Verify(x => x.GetByTypeIdAsync(8), Times.Exactly(exists ? 1 : 0));
        if (exists) result.Data!.ModelCount.Should().Be(2);
    }

    [Theory]
    [InlineData(0, 0, false)]
    [InlineData(150, 500, true)]
    [InlineData(151, 500, false)]
    [InlineData(150, 501, false)]
    public void CreateAndUpdate_ValidateNameAndDescriptionBoundaries(int nameLength, int descriptionLength, bool valid)
    {
        var name = new string('a', nameLength);
        var description = new string('b', descriptionLength);
        new CreateInstrumentTypeCommandValidator().Validate(new CreateInstrumentTypeCommand(new() { TypeName = name, Description = description })).IsValid.Should().Be(valid);
        new UpdateInstrumentTypeCommandValidator().Validate(new UpdateInstrumentTypeCommand(8, new() { TypeName = name, Description = description })).IsValid.Should().Be(valid);
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(-1, false)]
    [InlineData(1, true)]
    public void Delete_ValidatesPositiveId(long id, bool valid) =>
        new DeleteInstrumentTypeCommandValidator().Validate(new DeleteInstrumentTypeCommand(id)).IsValid.Should().Be(valid);
}

