namespace PianoBeauty.Application.Common.Models;

public class PagedResult<T>
{
    public IReadOnlyList<T> Items
    {
        get;
    }
    public int Total
    {
        get;
    }
    public int Page
    {
        get;
    }
    public int PageSize
    {
        get;
    }
    public int TotalPages => (int)Math.Ceiling(Total / (double)PageSize);
    public bool HasPreviousPage => Page > 1;
    public bool HasNextPage => Page < TotalPages;

    public PagedResult(
        IReadOnlyList<T> items,
        int total,
        int page,
        int pageSize)
    {
        Items = items;
        Total = total;
        Page = page;
        PageSize = pageSize;
    }
}

public class PagedResult<TDto, TEntity> : PagedResult<TDto>
{
    public PagedResult(
        IReadOnlyList<TDto> items,
        int total,
        int page,
        int pageSize)
        : base(items, total, page, pageSize)
    {
    }
}
