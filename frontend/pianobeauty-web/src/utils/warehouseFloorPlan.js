import { areaPoints, polygonContainsBox, polygonError, transformFloorArea } from './floorGeometry.js';
import { floorObstacleError } from './floorPlanValidation.js';
import { floorRowError } from './floorRowValidation.js';
import { getFloorPianoCells, layoutFloorPianoCells } from './floorPianoCells.js';
import { layoutFloorRacks } from './floorStorageRows.js';
import { isLiquidationStorageLocation, liquidationZoneLabel } from './storageLocations.js';
export const FLOOR_CATEGORIES = {
  ACOUSTIC: { label: 'Đàn cơ', color: '#7c3aed', fill: '#f5f3ff', hasCells: true },
  ELECTRIC: { label: 'Đàn điện', color: '#0284c7', fill: '#f0f9ff', hasCells: true },
  ACCESSORY: { label: 'Phụ kiện', color: '#059669', fill: '#ecfdf5', hasCells: false },
  LIQUIDATION: { label: 'Đàn thanh lý', color: '#b45309', fill: '#fffbeb', hasCells: false },
  SPARE_PART: { label: 'Linh kiện', color: '#db2777', fill: '#fdf2f8', hasCells: false },
  WORK_ACOUSTIC: {
    label: 'Khu vực làm đàn cơ',
    defaultName: 'Khu vực làm đàn cơ',
    color: '#64748b',
    fill: '#f8fafc',
    isWorkspace: true,
  },
  WORK_ELECTRIC: {
    label: 'Khu vực làm đàn điện',
    defaultName: 'Khu vực làm đàn điện',
    color: '#0f766e',
    fill: '#f0fdfa',
    isWorkspace: true,
  },
  WORK_PICKING: {
    label: 'Khu vực soạn hàng',
    defaultName: 'Khu vực soạn hàng',
    color: '#be123c',
    fill: '#fff1f2',
    isWorkspace: true,
  },
};
export const isStorageFloorArea = (area) =>
  Boolean(FLOOR_CATEGORIES[area?.category]) && !FLOOR_CATEGORIES[area.category].isWorkspace;
export const isOpenFloorStorage = (category) =>
  category === 'ACCESSORY' || category === 'LIQUIDATION';
export const openFloorZoneName = (location, category) => {
  if (category === 'LIQUIDATION') {
    return liquidationZoneLabel(location);
  }
  const name = location?.locationName?.trim();
  const zone =
    location?.zone?.trim() ||
    (name && name !== location?.locationCode && !/^dãy\b/i.test(name) ? name : '');
  return zone && !/^(phụ kiện|phu kien|accessory)$/i.test(zone) ? zone : 'Khu vực Phụ Kiện';
};
export const blankFloorPlan = () => ({
  revision: '',
  width: 1200,
  height: 800,
  showGrid: true,
  snapToGrid: true,
  gridSize: 20,
  walls: [],
  tags: [],
  areas: [],
  rows: [],
});
export const floorId = () => crypto.randomUUID();
export const snapFloor = (value, size = 10, enabled = true) =>
  enabled ? Math.round(value / size) * size : Math.round(value * 100) / 100;
export const floorCategory = (loc) => {
  if (loc?.locationType === 'SPARE_PART') {
    return 'SPARE_PART';
  }
  const text = `${loc?.zone || ''} ${loc?.description || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase();
  const marker = text.match(/\[CAT:(ACOUSTIC|ELECTRIC|ACCESSORY|LIQUIDATION)\]/)?.[1];
  if (marker) {
    return marker;
  }
  if (isLiquidationStorageLocation(loc)) {
    return 'LIQUIDATION';
  }
  if (
    loc?.locationType === 'ACCESSORY' ||
    /PHU KIEN|ACCESSORY/.test(text) ||
    /^PK-/.test(loc?.locationCode || '')
  ) {
    return 'ACCESSORY';
  }
  if (/DAN DIEN|ELECTRIC|DIGITAL/.test(text)) {
    return 'ELECTRIC';
  }
  if (/DAN CO|ACOUSTIC/.test(text)) {
    return 'ACOUSTIC';
  }
  if (/DA SUA CHUA|REPAIRED/.test(text)) {
    return 'REPAIRED';
  }
  return 'LEGACY'; // New/Used describes condition, not an instrument's mechanism.
};
export function warehouseRows(locations) {
  const groups = new Map();
  for (const loc of locations.filter(
    (l) =>
      l.isActive !== false && !['REPAIR_WORKSPACE', 'PICKING_WORKSPACE'].includes(l.locationType),
  )) {
    const key = JSON.stringify([
      loc.locationType || 'INSTRUMENT',
      loc.zone || '',
      loc.aisle || 'Dãy chung',
    ]);
    if (!groups.has(key)) {
      groups.set(key, {
        id: `existing-${loc.locationId}`,
        name: loc.aisle || 'Dãy chung',
        zone: loc.zone || 'Chưa phân khu',
        category: floorCategory(loc),
        sourceType: loc.locationType || 'INSTRUMENT',
        locationIds: [],
        count: 0,
        capacity: loc.quantityBox || 10,
        width: 160,
        height: 80,
        x: 0,
        y: 0,
        areaId: null,
      });
    }
    const row = groups.get(key);
    row.locationIds.push(Number(loc.locationId));
    row.count++;
  }
  return [...groups.values()];
}
export function mergeFloorRows(document, locations) {
  const existing = warehouseRows(locations);
  const rows = [];
  for (const saved of document.rows) {
    const actual = existing.find((row) =>
      row.locationIds.some((id) => saved.locationIds.includes(id)),
    );
    if (actual) {
      rows.push({
        ...actual,
        ...saved,
        name: actual.name,
        locationIds: actual.locationIds,
        count: actual.count,
        sourceType: actual.sourceType,
      });
      existing.splice(existing.indexOf(actual), 1);
    }
  }
  // Open storage is represented by the area itself, not a synthetic row named
  // "Dãy chung" for each zone. Keep explicitly placed legacy rows above.
  return {
    ...blankFloorPlan(),
    ...document,
    rows: [...rows, ...existing.filter((row) => !isOpenFloorStorage(row.category))],
  };
}

export function findFloorLocationBounds(document, locations, target) {
  const location = locations.find((loc) =>
    target.code ? loc.locationCode === target.code : String(loc.locationId) === String(target.id),
  );
  const code = target.code || location?.locationCode;
  if (FLOOR_CATEGORIES[code]?.isWorkspace) {
    return document.areas.find((area) => area.category === code) || null;
  }
  if (!location) {
    return null;
  }

  const id = String(location.locationId);
  const row = document.rows.find(
    (item) => item.areaId && item.locationIds.some((value) => String(value) === id),
  );
  const area = row && document.areas.find((item) => item.id === row.areaId);
  const category = floorCategory(location);
  if (isOpenFloorStorage(category)) {
    if (area?.category === category) {
      return area;
    }
    const zone = openFloorZoneName(location, category);
    return (
      document.areas.find(
        (item) =>
          item.category === category &&
          openFloorZoneName({ zone: item.name }, category).localeCompare(zone, 'vi', {
            sensitivity: 'base',
          }) === 0,
      ) || null
    );
  }
  if (!isStorageFloorArea(area)) {
    return null;
  }

  if (FLOOR_CATEGORIES[area.category].hasCells) {
    const cell = layoutFloorPianoCells(row, getFloorPianoCells(row, locations)).find(
      (item) => String(item.id) === id,
    );
    return cell ? { x: cell.x, y: cell.y, width: cell.size, height: cell.size } : null;
  }
  if (area.category === 'SPARE_PART') {
    return layoutFloorRacks(row, locations).find((rack) => String(rack.id) === id) || null;
  }
  return row;
}

export const fitsFloorArea = (row, area) => polygonContainsBox(areaPoints(area), row);
export const compatibleFloorRow = (row, area) => {
  if (!isStorageFloorArea(area)) {
    return false;
  }
  if (isOpenFloorStorage(area.category)) {
    return row.category === area.category && row.locationIds.length > 0;
  }
  if (isOpenFloorStorage(row.category)) {
    return false;
  }
  if (row.sourceType === 'SPARE_PART') {
    return area.category === 'SPARE_PART';
  }
  if (row.sourceType === 'INSTRUMENT' && row.locationIds.length) {
    return ['ACOUSTIC', 'ELECTRIC'].includes(area.category);
  }
  return true;
};
export function findFloorRowPlacement(row, areaId, document) {
  const area = document.areas.find((a) => a.id === areaId);
  if (!area || !compatibleFloorRow(row, area) || area.width < 40 || area.height < 40) {
    return null;
  }
  const occupied = document.rows.filter((r) => r.id !== row.id && r.areaId === areaId);
  const points = areaPoints(area);
  const sizes = [];
  const addSize = (width, height) => {
    width = Math.min(width, area.width);
    height = Math.min(height, area.height);
    if (
      width >= 40 &&
      height >= 40 &&
      !sizes.some((s) => s.width === width && s.height === height)
    ) {
      sizes.push({ width, height });
    }
  };
  const width = Math.max(40, row.width),
    height = Math.max(40, row.height);
  // Keep the preferred footprint when possible, then fit/rotate/shrink the
  // drawing. The number of cells/racks and existing location IDs stay intact.
  addSize(width, height);
  addSize(height, width);
  for (const scale of [0.75, 0.5]) {
    addSize(Math.max(40, width * scale), height);
    addSize(width, Math.max(40, height * scale));
    addSize(Math.max(40, width * scale), Math.max(40, height * scale));
  }
  addSize(40, height);
  addSize(width, 40);
  addSize(40, 40);
  const grid = document.snapToGrid !== false;
  const step = grid ? document.gridSize || 10 : 10;
  const positions = (axis, size, aligned) => {
    const start = area[axis],
      end = start + (axis === 'x' ? area.width : area.height) - size;
    const values = [];
    const add = (value) => {
      if (value >= start - 1e-7 && value <= end + 1e-7) {
        values.push(Math.max(start, Math.min(end, value)));
      }
    };
    const addNear = (value) => {
      if (aligned) {
        add(Math.ceil(value / step) * step);
        add(Math.floor(value / step) * step);
      } else {
        add(value);
      }
    };
    addNear(start + 10);
    addNear(start);
    addNear(end);
    for (const p of points) {
      addNear(p[axis]);
      addNear(p[axis] - size);
    }
    for (const r of occupied) {
      addNear(r[axis] + (axis === 'x' ? r.width : r.height));
      addNear(r[axis] - size);
    }
    // Grid sampling also covers angled/concave boundaries away from vertices.
    if (aligned) {
      for (let value = Math.ceil(start / step) * step; value <= end; value += step) {
        add(value);
      }
    } else {
      for (let value = start; value <= end; value += 10) {
        add(value);
      }
    }
    return [...new Set(values)];
  };
  for (const aligned of grid ? [true, false] : [false]) {
    for (const size of sizes) {
      const xs = positions('x', size.width, aligned),
        ys = positions('y', size.height, aligned);
      for (const y of ys) {
        for (const x of xs) {
          const candidate = { ...row, ...size, x, y, areaId };
          if (
            !occupied.some(
              (r) =>
                x < r.x + r.width &&
                x + size.width > r.x &&
                y < r.y + r.height &&
                y + size.height > r.y,
            ) &&
            fitsFloorArea(candidate, area)
          ) {
            return candidate;
          }
        }
      }
    }
  }
  return null;
}
export function moveFloorRow(row, x, y, document) {
  const moved = {
    ...row,
    x: Math.max(
      0,
      Math.min(
        document.width - row.width,
        snapFloor(x, document.gridSize || 10, document.snapToGrid !== false),
      ),
    ),
    y: Math.max(
      0,
      Math.min(
        document.height - row.height,
        snapFloor(y, document.gridSize || 10, document.snapToGrid !== false),
      ),
    ),
  };
  moved.areaId =
    document.areas.find((a) => fitsFloorArea(moved, a) && compatibleFloorRow(row, a))?.id || null;
  return moved;
}
export function resizeFloorArea(area, handle, dx, dy, document) {
  const snap = (v) => snapFloor(v, document.gridSize || 10, document.snapToGrid !== false);
  let left = area.x, right = area.x + area.width;
  let top = area.y, bottom = area.y + area.height;
  if (handle.includes('w')) left = Math.max(0, Math.min(right - 40, snap(left + dx)));
  if (handle.includes('e')) right = Math.min(document.width, Math.max(left + 40, snap(right + dx)));
  if (handle.includes('n')) top = Math.max(0, Math.min(bottom - 40, snap(top + dy)));
  if (handle.includes('s')) bottom = Math.min(document.height, Math.max(top + 40, snap(bottom + dy)));
  const next = transformFloorArea(area, { x: left, y: top, width: right - left, height: bottom - top });
  if (document.rows.some((row) => row.areaId === area.id && !fitsFloorArea(row, next)) ||
      floorObstacleError(document.areas.map((a) => a.id === area.id ? next : a), document.walls)) {
    return area;
  }
  return next;
}

export function resizeFloorRow(row, handle, dx, dy, document) {
  const snap = (v) => snapFloor(v, document.gridSize || 10, document.snapToGrid !== false);
  let left = row.x,
    right = row.x + row.width,
    top = row.y,
    bottom = row.y + row.height;
  if (handle.includes('w')) {
    left = Math.max(0, Math.min(right - 40, snap(left + dx)));
  }
  if (handle.includes('e')) {
    right = Math.min(document.width, Math.max(left + 40, snap(right + dx)));
  }
  if (handle.includes('n')) {
    top = Math.max(0, Math.min(bottom - 40, snap(top + dy)));
  }
  if (handle.includes('s')) {
    bottom = Math.min(document.height, Math.max(top + 40, snap(bottom + dy)));
  }
  const next = { ...row, x: left, y: top, width: right - left, height: bottom - top };
  const area = document.areas.find((a) => a.id === row.areaId);
  if (!area || fitsFloorArea(next, area)) {
    return next;
  }
  // Stop at the actual polygon boundary while keeping the opposite edge fixed.
  if (!fitsFloorArea(row, area)) {
    return row;
  }
  let low = 0,
    high = 1,
    best = row;
  for (let i = 0; i < 30; i++) {
    const t = (low + high) / 2,
      candidate = {
        ...row,
        x: row.x + (next.x - row.x) * t,
        y: row.y + (next.y - row.y) * t,
        width: row.width + (next.width - row.width) * t,
        height: row.height + (next.height - row.height) * t,
      };
    if (fitsFloorArea(candidate, area)) {
      best = candidate;
      low = t;
    } else {
      high = t;
    }
  }
  return best;
}
export function validateFloorPlan(plan) {
  if (plan.areas.some((a) => !a.name.trim())) {
    return 'Hãy nhập tên cho tất cả khu vực.';
  }
  if (
    new Set(plan.areas.map((a) => a.name.trim().toLocaleLowerCase('vi'))).size !== plan.areas.length
  ) {
    return 'Tên khu vực không được trùng nhau.';
  }
  for (let i = 0; i < plan.areas.length; i++) {
    const shape = areaPoints(plan.areas[i]),
      invalid = polygonError(shape);
    if (invalid) {
      return invalid;
    }
    if (shape.some((p) => p.x < 0 || p.y < 0 || p.x > plan.width || p.y > plan.height)) {
      return 'Khu vực nằm ngoài khung vẽ.';
    }
  }
  const obstacleError = floorObstacleError(plan.areas, plan.walls);
  if (obstacleError) {
    return obstacleError;
  }
  for (const row of plan.rows) {
    const rowError = floorRowError(row, plan.rows);
    if (rowError) {
      return rowError;
    }
    if (!row.areaId) {
      if (!row.locationIds.length) {
        return `Hãy đặt dãy ${row.name} vào khu vực trước khi lưu.`;
      }
      continue;
    }
    if (
      ![row.x, row.y, row.width, row.height].every(Number.isFinite) ||
      row.width < 40 ||
      row.height < 40 ||
      row.x < 0 ||
      row.y < 0 ||
      row.x + row.width > plan.width ||
      row.y + row.height > plan.height
    ) {
      return `Kích thước hoặc vị trí dãy ${row.name} không hợp lệ (tối thiểu 40 × 40).`;
    }
    const area = plan.areas.find((a) => a.id === row.areaId);
    if (!area || !fitsFloorArea(row, area) || !compatibleFloorRow(row, area)) {
      return `Dãy ${row.name} chưa nằm trong khu vực phù hợp.`;
    }
    if (
      plan.rows.some(
        (r) =>
          r.id !== row.id &&
          r.areaId === row.areaId &&
          r.x < row.x + row.width &&
          r.x + r.width > row.x &&
          r.y < row.y + row.height &&
          r.y + r.height > row.y,
      )
    ) {
      return `Dãy ${row.name} đang chồng lên dãy khác.`;
    }
  }
  return '';
}

// A starting drawing based on the supplied sketch. No warehouse locations are
// created until the user adds rows and explicitly saves the configuration.
export function referenceFloorPlan(revision = '') {
  const wall = (x1, y1, x2, y2) => ({ id: floorId(), x1, y1, x2, y2 });
  const tag = (label, x, y, kind = 'ROOM') => ({ id: floorId(), label, x, y, kind });
  const area = (name, category, x, y, width, height) => ({
    id: floorId(),
    name,
    category,
    x,
    y,
    width,
    height,
  });
  return {
    ...blankFloorPlan(),
    revision,
    width: 1200,
    height: 1600,
    walls: [
      wall(0, 290, 560, 290),
      wall(740, 290, 870, 290),
      wall(1050, 290, 1200, 290),
      wall(0, 510, 540, 510),
      wall(220, 290, 220, 730),
      wall(390, 290, 390, 510),
      wall(540, 290, 540, 510),
      wall(0, 730, 220, 730),
      wall(1030, 290, 1030, 1600),
      wall(1030, 590, 1200, 590),
      wall(1030, 990, 1200, 990),
      wall(1030, 1280, 1200, 1280),
    ],
    tags: [
      tag('Showroom', 500, 140),
      tag('Cửa showroom', 635, 290, 'DOOR'),
      tag('Cửa showroom', 950, 290, 'DOOR'),
      tag('Phòng giám đốc', 100, 400),
      tag('Văn phòng', 300, 400),
      tag('Văn phòng', 455, 400),
      tag('Bếp', 580, 350),
      tag('Phòng giám đốc', 100, 620),
      tag('WC', 1110, 430),
      tag('Phòng nghỉ nhân viên', 1110, 780),
      tag('Phòng hoàn thiện đàn cơ', 1110, 1120),
      tag('Phòng sơn', 1110, 1420),
      tag('Lối đi', 370, 800, 'PATH'),
      tag('Lối đi', 960, 660, 'PATH'),
      tag('Cửa phụ', 20, 1000, 'DOOR'),
      tag('Cửa chính', 650, 1570, 'DOOR'),
    ],
    areas: [
      area('Khu vực Đàn cơ', 'ACOUSTIC', 570, 530, 350, 630),
      area('Khu vực Đàn điện', 'ELECTRIC', 40, 1400, 440, 150),
      area('Khu vực làm đàn cơ', 'WORK_ACOUSTIC', 740, 1200, 270, 340),
      area('Khu vực làm đàn điện', 'WORK_ELECTRIC', 40, 1140, 400, 230),
    ],
    rows: [],
  };
}
