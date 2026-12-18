const EPS = 1e-7;
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < EPS;
const onSegment = (p, a, b) =>
  Math.abs(cross(a, b, p)) < EPS &&
  p.x >= Math.min(a.x, b.x) - EPS &&
  p.x <= Math.max(a.x, b.x) + EPS &&
  p.y >= Math.min(a.y, b.y) - EPS &&
  p.y <= Math.max(a.y, b.y) + EPS;
const edges = (points) => points.map((p, i) => [p, points[(i + 1) % points.length]]);
export const boxPoints = (b) => [
  { x: b.x, y: b.y },
  { x: b.x + b.width, y: b.y },
  { x: b.x + b.width, y: b.y + b.height },
  { x: b.x, y: b.y + b.height },
];
export const areaPoints = (area) => (area.points?.length ? area.points : boxPoints(area));
export const polygonBounds = (points) => {
  const x = Math.min(...points.map((p) => p.x)),
    y = Math.min(...points.map((p) => p.y));
  return {
    x,
    y,
    width: Math.max(...points.map((p) => p.x)) - x,
    height: Math.max(...points.map((p) => p.y)) - y,
  };
};
export function polygonLabelPosition(points) {
  const bounds = polygonBounds(points);
  let best = { x: bounds.x + 8, y: bounds.y + 20, width: bounds.width - 16 };
  let bestWidth = 0;
  for (let i = 0; i < 10; i++) {
    const y = bounds.y + Math.min(24, bounds.height / 4) + (i * (bounds.height - 30)) / 10;
    const xs = edges(points)
      .filter(([a, b]) => a.y > y !== b.y > y)
      .map(([a, b]) => a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
      .sort((a, b) => a - b);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      if (xs[j + 1] - xs[j] > bestWidth) {
        bestWidth = xs[j + 1] - xs[j];
        best = { x: xs[j] + 8, y, width: bestWidth - 16 };
      }
    }
    if (bestWidth >= Math.min(180, bounds.width / 2)) {
      break;
    }
  }
  return best;
}
const signedArea = (points) =>
  edges(points).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0) / 2;
const properCross = (a, b, c, d) =>
  cross(a, b, c) * cross(a, b, d) < -EPS && cross(c, d, a) * cross(c, d, b) < -EPS;
const intersects = (a, b, c, d) =>
  properCross(a, b, c, d) ||
  onSegment(a, c, d) ||
  onSegment(b, c, d) ||
  onSegment(c, a, b) ||
  onSegment(d, a, b);
export function pointInPolygon(p, points, boundary = true) {
  if (edges(points).some(([a, b]) => onSegment(p, a, b))) {
    return boundary;
  }
  let inside = false;
  for (const [a, b] of edges(points)) {
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}
export function polygonError(points) {
  if (!Array.isArray(points) || points.length < 3 || points.length > 64) {
    return 'Khu vực cần từ 3 đến 64 đỉnh.';
  }
  if (points.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    return 'Tọa độ đỉnh không hợp lệ.';
  }
  const segments = edges(points);
  for (let i = 0; i < segments.length; i++) {
    const [a, b] = segments[i];
    if (same(a, b)) {
      return 'Hai đỉnh liên tiếp không được trùng nhau.';
    }
    for (let j = i + 1; j < segments.length; j++) {
      const [c, d] = segments[j];
      if (j === i + 1 || (i === 0 && j === segments.length - 1)) {
        const shared = j === i + 1 ? b : a,
          one = j === i + 1 ? a : b,
          two = j === i + 1 ? d : c;
        if (
          Math.abs(cross(one, shared, two)) < EPS &&
          (one.x - shared.x) * (two.x - shared.x) + (one.y - shared.y) * (two.y - shared.y) > 0
        ) {
          return 'Các cạnh không được gập ngược hoặc chồng lên nhau.';
        }
      } else if (intersects(a, b, c, d)) {
        return 'Các cạnh khu vực không được tự cắt hoặc chạm nhau.';
      }
    }
  }
  const bounds = polygonBounds(points);
  if (bounds.width < 40 || bounds.height < 40 || Math.abs(signedArea(points)) < 100) {
    return 'Khu vực quá nhỏ hoặc các đỉnh nằm trên một đường thẳng.';
  }
  return '';
}

// Check whole edges, including intervals split by a concave boundary. Testing
// only a row's corners would incorrectly accept a row bridging a U-shaped gap.
function segmentParameters(a, b, polygon) {
  const ts = [0, 1],
    dx = b.x - a.x,
    dy = b.y - a.y,
    length2 = dx * dx + dy * dy;
  for (const [c, d] of edges(polygon)) {
    const ex = d.x - c.x,
      ey = d.y - c.y,
      den = dx * ey - dy * ex;
    if (Math.abs(den) > EPS) {
      const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / den,
        u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / den;
      if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) {
        ts.push(Math.max(0, Math.min(1, t)));
      }
    } else if (Math.abs(cross(a, b, c)) < EPS) {
      for (const p of [c, d]) {
        const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2;
        if (t > 0 && t < 1) {
          ts.push(t);
        }
      }
    }
  }
  ts.sort((a, b) => a - b);
  return ts;
}
function segmentInside(a, b, polygon) {
  const ts = segmentParameters(a, b, polygon),
    dx = b.x - a.x,
    dy = b.y - a.y;
  return ts.every(
    (t, i) =>
      !i ||
      pointInPolygon(
        { x: a.x + (dx * (ts[i - 1] + t)) / 2, y: a.y + (dy * (ts[i - 1] + t)) / 2 },
        polygon,
      ),
  );
}
export function segmentEntersPolygon(a, b, polygon) {
  if (pointInPolygon(a, polygon, false) || pointInPolygon(b, polygon, false)) {
    return true;
  }
  const ts = segmentParameters(a, b, polygon),
    dx = b.x - a.x,
    dy = b.y - a.y;
  return ts.some(
    (t, i) =>
      i > 0 &&
      t - ts[i - 1] > EPS &&
      pointInPolygon(
        { x: a.x + (dx * (ts[i - 1] + t)) / 2, y: a.y + (dy * (ts[i - 1] + t)) / 2 },
        polygon,
        false,
      ),
  );
}
export const wallAreaConflict = (wall, areas) =>
  areas.find((area) =>
    segmentEntersPolygon({ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }, areaPoints(area)),
  );
export function polygonContainsBox(polygon, box) {
  const points = boxPoints(box);
  return (
    points.every((p) => pointInPolygon(p, polygon)) &&
    edges(points).every(([a, b]) => segmentInside(a, b, polygon))
  );
}
export function polygonsOverlap(a, b) {
  const aa = polygonBounds(a),
    bb = polygonBounds(b);
  if (
    aa.x + aa.width <= bb.x + EPS ||
    bb.x + bb.width <= aa.x + EPS ||
    aa.y + aa.height <= bb.y + EPS ||
    bb.y + bb.height <= aa.y + EPS
  ) {
    return false;
  }
  if (a.some((p) => pointInPolygon(p, b, false)) || b.some((p) => pointInPolygon(p, a, false))) {
    return true;
  }
  if (edges(a).some(([p, q]) => edges(b).some(([r, s]) => properCross(p, q, r, s)))) {
    return true;
  }
  // Covers identical polygons and interiors on the same side of a shared edge.
  for (const [source, target] of [
    [a, b],
    [b, a],
  ]) {
    for (const [p, q] of edges(source)) {
      const length = Math.hypot(q.x - p.x, q.y - p.y),
        sign = Math.sign(signedArea(source));
      const sample = {
        x: (p.x + q.x) / 2 - ((sign * (q.y - p.y)) / length) * 0.001,
        y: (p.y + q.y) / 2 + ((sign * (q.x - p.x)) / length) * 0.001,
      };
      if (pointInPolygon(sample, source, false) && pointInPolygon(sample, target, false)) {
        return true;
      }
    }
  }
  return false;
}
export function transformFloorArea(area, updates) {
  const next = { ...area, ...updates };
  if (area.points?.length) {
    next.points = area.points.map((p) => ({
      x: next.x + ((p.x - area.x) * next.width) / area.width,
      y: next.y + ((p.y - area.y) * next.height) / area.height,
    }));
  }
  return next;
}
