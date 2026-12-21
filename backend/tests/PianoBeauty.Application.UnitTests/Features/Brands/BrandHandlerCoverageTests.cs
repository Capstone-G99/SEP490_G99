using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Brands.Commands;
using PianoBeauty.Application.Features.Brands.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Brands;

public sealed class BrandHandlerCoverageTests
{
    [Theory]
    [InlineData(false, 201)]
    [InlineData(true, 409)]
    public async Task Create_RejectsDuplicateOrPersistsActiveBrand(bool duplicate, int expected)
    {
        var repository = new Mock<IBrandRepository>();
        repository.Setup(x => x.ExistsByNameAsync("Yamaha", null)).ReturnsAsync(duplicate);
        repository.Setup(x => x.AddAsync(It.IsAny<Brand>())).ReturnsAsync((Brand b) => { b.BrandId = 8; return b; });
        var result = await new CreateBrandCommandHandler(repository.Object)
            .Handle(new(new() { BrandName = "Yamaha", Description = "Japan" }));
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.AddAsync(It.Is<Brand>(b => b.BrandName == "Yamaha" && b.IsActive && b.Description == "Japan")),
            Times.Exactly(duplicate ? 0 : 1));
        if (!duplicate)
        {
            result.Data!.BrandId.Should().Be(8);
            result.Data.IsActive.Should().BeTrue();
        }
    }

    [Theory]
    [InlineData(false, false, 404)]
    [InlineData(true, true, 409)]
    [InlineData(true, false, 200)]
    public async Task Update_ChecksExistenceAndDuplicateBeforeWriting(bool exists, bool duplicate, int expected)
    {
        var repository = new Mock<IBrandRepository>();
        var brand = new Brand { BrandId = 8, BrandName = "Old", IsActive = true };
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? brand : null);
        repository.Setup(x => x.ExistsByNameAsync("New", 8)).ReturnsAsync(duplicate);
        var result = await new UpdateBrandCommandHandler(repository.Object)
            .Handle(new(8, new() { BrandName = "New", Description = "Updated", IsActive = false }));
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.UpdateAsync(brand), Times.Exactly(expected == 200 ? 1 : 0));
        brand.BrandName.Should().Be(expected == 200 ? "New" : "Old");
        if (expected == 200)
        {
            result.Data!.Description.Should().Be("Updated");
            result.Data.IsActive.Should().BeFalse();
        }
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 204)]
    public async Task Delete_ArchivesExistingBrand(bool exists, int expected)
    {
        var repository = new Mock<IBrandRepository>();
        var brand = new Brand { BrandId = 8, IsActive = true };
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? brand : null);
        var result = await new DeleteBrandCommandHandler(repository.Object).Handle(new(8));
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
        var repository = new Mock<IBrandRepository>();
        repository.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<Brand> {
            new() { BrandId = 1, BrandName = "Active", IsActive = true },
            new() { BrandId = 2, BrandName = "Archived", IsActive = false } });
        var result = await new GetAllBrandsQueryHandler(repository.Object).Handle(new(active));
        result.StatusCode.Should().Be(200);
        result.Data.Should().HaveCount(count);
        if (active.HasValue) result.Data.Should().OnlyContain(x => x.IsActive == active);
        result.Data!.Select(x => x.BrandId).Should().OnlyContain(x => x == 1 || x == 2);
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 200)]
    public async Task Detail_ReturnsModelCountOr404(bool exists, int expected)
    {
        var repository = new Mock<IBrandRepository>();
        var models = new Mock<IInstrumentModelRepository>();
        repository.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(exists ? new Brand { BrandId = 8, BrandName = "Yamaha" } : null);
        models.Setup(x => x.GetByBrandIdAsync(8)).ReturnsAsync(new List<InstrumentModel> { new(), new() });
        var result = await new GetBrandByIdQueryHandler(repository.Object, models.Object).Handle(new(8), default);
        result.StatusCode.Should().Be(expected);
        models.Verify(x => x.GetByBrandIdAsync(8), Times.Exactly(exists ? 1 : 0));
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
        new CreateBrandCommandValidator().Validate(new CreateBrandCommand(new() { BrandName = name, Description = description })).IsValid.Should().Be(valid);
        new UpdateBrandCommandValidator().Validate(new UpdateBrandCommand(8, new() { BrandName = name, Description = description })).IsValid.Should().Be(valid);
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(-1, false)]
    [InlineData(1, true)]
    public void Delete_ValidatesPositiveId(long id, bool valid) =>
        new DeleteBrandCommandValidator().Validate(new DeleteBrandCommand(id)).IsValid.Should().Be(valid);
}
