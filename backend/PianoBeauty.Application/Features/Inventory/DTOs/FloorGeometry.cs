namespace PianoBeauty.Application.Features.Inventory.DTOs;

public static class FloorGeometry
{
    private const double Eps = 1e-7;
    private static double Cross(FloorPoint a, FloorPoint b, FloorPoint c)
    {
        return (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
    }
    private static IEnumerable<(FloorPoint a, FloorPoint b)> Edges(IReadOnlyList<FloorPoint> p)
    {
        return p.Select((a, i) => (a, p[(i + 1) % p.Count]));
    }
    private static bool OnSegment(FloorPoint p, FloorPoint a, FloorPoint b)
    {
        return Math.Abs(Cross(a, b, p)) < Eps && p.X >= Math.Min(a.X, b.X) - Eps && p.X <= Math.Max(a.X, b.X) + Eps && p.Y >= Math.Min(a.Y, b.Y) - Eps && p.Y <= Math.Max(a.Y, b.Y) + Eps;
    }
    private static bool ProperCross(
        FloorPoint a,
        FloorPoint b,
        FloorPoint c,
        FloorPoint d)
    {
        return Cross(a, b, c) * Cross(a, b, d) < -Eps && Cross(c, d, a) * Cross(c, d, b) < -Eps;
    }
    private static bool Intersects(
        FloorPoint a,
        FloorPoint b,
        FloorPoint c,
        FloorPoint d)
    {
        return ProperCross(a, b, c, d) || OnSegment(a, c, d) || OnSegment(b, c, d) || OnSegment(c, a, b) || OnSegment(d, a, b);
    }
    private static double SignedArea(IReadOnlyList<FloorPoint> points)
    {
        return Edges(points).Sum(e => e.a.X * e.b.Y - e.b.X * e.a.Y) / 2;
    }
    public static List<FloorPoint> BoxPoints(FloorBox b)
    {
        return [new(b.X, b.Y), new(b.X + b.Width, b.Y), new(b.X + b.Width, b.Y + b.Height), new(b.X, b.Y + b.Height)];
    }
    public static IReadOnlyList<FloorPoint> Points(FloorArea area)
    {
        return area.Points is { Count: > 0 } ? area.Points : BoxPoints(area);
    }
    public static void UpdateBounds(FloorArea area)
    {
        var points = Points(area);
        var x = points.Min(p => p.X);
        var y = points.Min(p => p.Y);
        area.X = x;
        area.Y = y;
        area.Width = points.Max(p => p.X) - x;
        area.Height = points.Max(p => p.Y) - y;
    }
    public static bool PointIn(FloorPoint p, IReadOnlyList<FloorPoint> polygon, bool boundary = true)
    {
        if (Edges(polygon).Any(e => OnSegment(p, e.a, e.b)))
        {
            return boundary;
        }

        var inside = false;
        foreach (var (a, b) in Edges(polygon))
        {
            if ((a.Y > p.Y) != (b.Y > p.Y) && p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X)
            {
                inside = !inside;
            }
        }

        return inside;
    }
    public static bool IsSimple(IReadOnlyList<FloorPoint> points)
    {
        if (points.Count is < 3 or > 64 || points.Any(p => p is null || !double.IsFinite(p.X) || !double.IsFinite(p.Y)))
        {
            return false;
        }

        var segments = Edges(points).ToList();
        for (var i = 0; i < segments.Count; i++)
        {
            var (a, b) = segments[i];
            if (Math.Abs(a.X - b.X) + Math.Abs(a.Y - b.Y) < Eps)
            {
                return false;
            }

            for (var j = i + 1; j < segments.Count; j++)
            {
                var (c, d) = segments[j];
                if (j == i + 1 || (i == 0 && j == segments.Count - 1))
                {
                    var shared = j == i + 1 ? b : a;
                    var one = j == i + 1 ? a : b;
                    var two = j == i + 1 ? d : c;
                    if (Math.Abs(Cross(one, shared, two)) < Eps && (one.X - shared.X) * (two.X - shared.X) + (one.Y - shared.Y) * (two.Y - shared.Y) > 0)
                    {
                        return false;
                    }
                }
                else if (Intersects(a, b, c, d))
                {
                    return false;
                }
            }
        }
        return Math.Abs(SignedArea(points)) >= 100;
    }
    private static List<double> SegmentParameters(FloorPoint a, FloorPoint b, IReadOnlyList<FloorPoint> polygon)
    {
        var ts = new List<double> { 0, 1 };
        var dx = b.X - a.X;
        var dy = b.Y - a.Y;
        var length2 = dx * dx + dy * dy;
        foreach (var (c, d) in Edges(polygon))
        {
            var ex = d.X - c.X;
            var ey = d.Y - c.Y;
            var den = dx * ey - dy * ex;
            if (Math.Abs(den) > Eps)
            {
                var t = ((c.X - a.X) * ey - (c.Y - a.Y) * ex) / den;
                var u = ((c.X - a.X) * dy - (c.Y - a.Y) * dx) / den;
                if (t >= -Eps && t <= 1 + Eps && u >= -Eps && u <= 1 + Eps)
                {
                    ts.Add(Math.Clamp(t, 0, 1));
                }
            }
            else if (Math.Abs(Cross(a, b, c)) < Eps)
            {
                foreach (var p in new[] { c, d })
                {
                    var t = ((p.X - a.X) * dx + (p.Y - a.Y) * dy) / length2;
                    if (t > 0 && t < 1)
                    {
                        ts.Add(t);
                    }
                }
            }
        }
        ts.Sort();
        return ts;
    }
    private static bool SegmentInside(FloorPoint a, FloorPoint b, IReadOnlyList<FloorPoint> polygon)
    {
        var ts = SegmentParameters(a, b, polygon);
        var dx = b.X - a.X;
        var dy = b.Y - a.Y;
        for (var i = 1; i < ts.Count; i++)
        {
            if (!PointIn(new(a.X + dx * (ts[i - 1] + ts[i]) / 2, a.Y + dy * (ts[i - 1] + ts[i]) / 2), polygon))
            {
                return false;
            }
        }

        return true;
    }
    public static bool SegmentEntersPolygon(FloorPoint a, FloorPoint b, IReadOnlyList<FloorPoint> polygon)
    {
        if (PointIn(a, polygon, false) || PointIn(b, polygon, false))
        {
            return true;
        }

        var ts = SegmentParameters(a, b, polygon);
        var dx = b.X - a.X;
        var dy = b.Y - a.Y;
        for (var i = 1; i < ts.Count; i++)
        {
            if (ts[i] - ts[i - 1] > Eps && PointIn(new(a.X + dx * (ts[i - 1] + ts[i]) / 2, a.Y + dy * (ts[i - 1] + ts[i]) / 2), polygon, false))
            {
                return true;
            }
        }

        return false;
    }
    public static bool ContainsBox(FloorArea area, FloorBox box)
    {
        var outer = Points(area);
        var corners = BoxPoints(box);
        return corners.All(p => PointIn(p, outer)) && Edges(corners).All(e => SegmentInside(e.a, e.b, outer));
    }
    public static bool Overlap(FloorArea left, FloorArea right)
    {
        if (left.X + left.Width <= right.X + Eps || right.X + right.Width <= left.X + Eps || left.Y + left.Height <= right.Y + Eps || right.Y + right.Height <= left.Y + Eps)
        {
            return false;
        }

        var a = Points(left);
        var b = Points(right);
        if (a.Any(p => PointIn(p, b, false)) || b.Any(p => PointIn(p, a, false)))
        {
            return true;
        }

        if (Edges(a).Any(e => Edges(b).Any(f => ProperCross(e.a, e.b, f.a, f.b))))
        {
            return true;
        }

        foreach (var (source, target) in new[] { (a, b), (b, a) })
        {
            foreach (var (p, q) in Edges(source))
            {
                var length = Math.Sqrt(Math.Pow(q.X - p.X, 2) + Math.Pow(q.Y - p.Y, 2));
                var sign = Math.Sign(SignedArea(source));
                var sample = new FloorPoint((p.X + q.X) / 2 - sign * (q.Y - p.Y) / length * .001, (p.Y + q.Y) / 2 + sign * (q.X - p.X) / length * .001);
                if (PointIn(sample, source, false) && PointIn(sample, target, false))
                {
                    return true;
                }
            }
        }

        return false;
    }
}

public sealed class FloorPoint
{
    public FloorPoint()
    {
    }
    public FloorPoint(double x, double y)
    {
        X = x;
        Y = y;
    }
    public double X { get; set; }
    public double Y { get; set; }
}
