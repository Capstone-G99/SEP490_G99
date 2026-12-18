using System.Text.Json.Serialization;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed class WarehouseFloorPlanDocument
{
    public string Revision { get; set; } = "";
    public double Width { get; set; } = 1200;
    public double Height { get; set; } = 800;
    public bool ShowGrid { get; set; } = true;
    public bool SnapToGrid { get; set; } = true;
    public int GridSize { get; set; } = 20;
    public List<FloorWall> Walls { get; set; } = [];
    public List<FloorTag> Tags { get; set; } = [];
    public List<FloorArea> Areas { get; set; } = [];
    public List<FloorRow> Rows { get; set; } = [];

    public string? Validate()
    {
        if (!double.IsFinite(Width) || !double.IsFinite(Height) || Width is < 400 or > 4000 || Height is < 400 or > 4000)
        {
            return "Kích thước mặt bằng phải từ 400 đến 4000.";
        }

        if (GridSize is < 5 or > 100)
        {
            return "Bước lưới phải từ 5 đến 100.";
        }

        if (Walls is null || Tags is null || Areas is null || Rows is null || Walls.Count > 500 || Tags.Count > 200 || Areas.Count > 100 || Rows.Count > 500)
        {
            return "Sơ đồ vượt giới hạn số đối tượng hoặc thiếu danh sách đối tượng.";
        }

        if (Walls.Any(w => w is null) || Tags.Any(t => t is null) || Areas.Any(a => a is null) || Rows.Any(r => r is null))
        {
            return "Đối tượng trên sơ đồ không được rỗng.";
        }

        var ids = Walls
            .Select(x => x.Id)
            .Concat(Tags.Select(x => x.Id))
            .Concat(Areas.Select(x => x.Id))
            .Concat(Rows.Select(x => x.Id))
            .ToList();
        if (ids.Any(x => string.IsNullOrWhiteSpace(x) || x.Length > 100) || ids.Distinct().Count() != ids.Count)
        {
            return "Mã đối tượng trên sơ đồ phải duy nhất.";
        }

        if (Walls.Any(w => !Point(w.X1, w.Y1) || !Point(w.X2, w.Y2) || Math.Abs(w.X1 - w.X2) + Math.Abs(w.Y1 - w.Y2) < 10))
        {
            return "Đường phân chia không hợp lệ hoặc nằm ngoài mặt bằng.";
        }

        if (Tags.Any(t => !Point(t.X, t.Y) || !Label(t.Label, 80) || !new[] { "ROOM", "DOOR", "PATH" }.Contains(t.Kind)))
        {
            return "Tag phòng, cửa hoặc lối đi không hợp lệ.";
        }

        foreach (var area in Areas)
        {
            if (area.Points is not null && !FloorGeometry.IsSimple(area.Points))
            {
                return "Khu vực cần 3–64 đỉnh; các cạnh không được tự cắt hoặc chồng lên nhau.";
            }

            FloorGeometry.UpdateBounds(area);
            if (!Label(area.Name, 100) || !Categories.Contains(area.Category) || !Box(area) || FloorGeometry.Points(area).Any(p => !Point(p.X, p.Y)))
            {
                return "Khu vực phải có tên, loại lưu trữ và các đỉnh hợp lệ trong mặt bằng.";
            }
        }
        if (Areas
            .Select(a => a.Name.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count() != Areas.Count)
        {
            return "Tên khu vực lưu trữ không được trùng nhau.";
        }

        if (Areas.Count(a => a.Category == "WORK_PICKING") > 1)
        {
            return "Chỉ được tạo một khu vực soạn hàng trên sơ đồ.";
        }

        for (var i = 0; i < Areas.Count; i++)
        {
            if (Areas.Skip(i + 1).Any(a => FloorGeometry.Overlap(Areas[i], a)))
            {
                return "Các khu vực lưu trữ không được chồng lên nhau.";
            }
        }

        foreach (var wall in Walls)
        {
            var area = Areas.FirstOrDefault(a => FloorGeometry.SegmentEntersPolygon(new(wall.X1, wall.Y1), new(wall.X2, wall.Y2), FloorGeometry.Points(a)));
            if (area is not null)
            {
                return $"Đường phân chia đi vào khu vực \"{area.Name}\". Chỉ được vẽ trong khoảng trống hoặc dọc biên khu vực.";
            }
        }
        var locationIds = new HashSet<long>();
        var rowNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in Rows)
        {
            if (!Label(row.Name, 50) || !Box(row) || row.LocationIds is null || row.LocationIds.Any(id => id <= 0 || !locationIds.Add(id)))
            {
                return "Dãy phải có tên, vị trí hợp lệ và không được gắn trùng vị trí kho.";
            }

            if (!rowNames.Add(row.Name.Trim().Normalize()))
            {
                return $"Tên dãy \"{row.Name.Trim()}\" đã tồn tại. Vui lòng chọn tên khác.";
            }

            if (row.Count < 1 || (row.LocationIds.Count == 0 && row.Count > 200) || row.Capacity is < 1 or > 1000)
            {
                return "Số ô / số kệ phải là số nguyên lớn hơn 0 (dãy mới tối đa 200); sức chứa kệ là số nguyên từ 1 đến 1000.";
            }

            var area = Areas.FirstOrDefault(a => a.Id == row.AreaId);
            if (area is null)
            {
                if (row.AreaId is not null || row.LocationIds.Count == 0)
                {
                    return $"Hãy đặt dãy {row.Name} vào khu vực trước khi lưu.";
                }

                continue; // Unplacing an existing row only removes it from the drawing.
            }
            if (area.Category is "WORK_ACOUSTIC" or "WORK_ELECTRIC" or "WORK_PICKING")
            {
                return $"{area.Name} là khoảng trống làm đàn, không được bố trí dãy, ô hoặc kệ.";
            }

            if (!FloorGeometry.ContainsBox(area, row))
            {
                return $"Dãy {row.Name} phải nằm hoàn toàn trong {area.Name}.";
            }

            if (Rows.Any(r => r.Id != row.Id && r.AreaId == row.AreaId && Overlap(row, r)))
            {
                return $"Dãy {row.Name} đang chồng lên một dãy khác.";
            }
        }
        return null;
    }

    public static readonly string[] Categories = ["ACOUSTIC", "ELECTRIC", "ACCESSORY", "LIQUIDATION", "SPARE_PART", "WORK_ACOUSTIC", "WORK_ELECTRIC", "WORK_PICKING"];
    private static bool Label(string? value, int max)
    {
        return !string.IsNullOrWhiteSpace(value) && value.Trim().Length <= max;
    }
    private bool Point(double x, double y)
    {
        return double.IsFinite(x) && double.IsFinite(y) && x >= 0 && y >= 0 && x <= Width && y <= Height;
    }
    private bool Box(FloorBox b)
    {
        return b.Width >= 40 && b.Height >= 40 && Point(b.X, b.Y) && Point(b.X + b.Width, b.Y + b.Height);
    }
    private static bool Overlap(FloorBox a, FloorBox b)
    {
        return a.X < b.X + b.Width && a.X + a.Width > b.X && a.Y < b.Y + b.Height && a.Y + a.Height > b.Y;
    }
}

public class FloorObject
{
    public string Id { get; set; } = "";
}
public sealed class FloorWall : FloorObject
{
    public double X1 { get; set; }
    public double Y1 { get; set; }
    public double X2 { get; set; }
    public double Y2 { get; set; }
}
public sealed class FloorTag : FloorObject
{
    public string Kind { get; set; } = "ROOM";
    public string Label { get; set; } = "Phòng";
    public double X { get; set; }
    public double Y { get; set; }
}
public class FloorBox : FloorObject
{
    public double X { get; set; }
    public double Y { get; set; }
    public double Width { get; set; }
    public double Height { get; set; }
}
public sealed class FloorArea : FloorBox
{
    public List<FloorPoint>? Points { get; set; }
    public string Name { get; set; } = "";
    public string Category { get; set; } = "ACOUSTIC";
}
public sealed class FloorRow : FloorBox
{
    public string Name { get; set; } = "";
    public string? AreaId { get; set; }
    public List<long> LocationIds { get; set; } = [];
    public int Count { get; set; } = 6;
    public int Capacity { get; set; } = 10;
    // Returned for UI compatibility checks, never used to authorize a database update.
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? SourceType { get; set; }
}
