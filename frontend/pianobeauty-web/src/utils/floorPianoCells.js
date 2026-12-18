import { getInstrumentGridRows, getInstrumentCellSequence } from './instrumentGrid.js';

export function getFloorPianoCells(row, locations, occupancy = {}) {
  const ids = new Set(row.locationIds.map(String));
  const actual = locations.filter((loc) => ids.has(String(loc.locationId)));
  // New rows in the editor preview the cells that will be created on save.
  const preview = !row.locationIds.length
    ? Array.from({ length: row.count }, (_, i) => ({
        locationId: `preview-${i}`,
        rack: String(i + 1),
        isActive: true,
      }))
    : actual;
  return getInstrumentGridRows(preview).flatMap((gridRow, position) =>
    [gridRow.left, gridRow.right]
      .map((loc, lane) =>
        loc
          ? {
              id: loc.locationId,
              number: getInstrumentCellSequence(loc),
              position,
              lane,
              occupied: Number(occupancy[loc.locationId] || 0) > 0,
              ...(loc.instrumentHold ? { instrumentHold: loc.instrumentHold } : {}),
              preview: !row.locationIds.length,
            }
          : null,
      )
      .filter(Boolean),
  );
}

export function getFloorPianoFrame(row) {
  const sideLabel = row.width >= 120 && row.height <= 64 && row.width >= row.height * 2;
  const labelWidth = sideLabel ? Math.min(120, row.width * 0.42) : 0;
  const header = sideLabel ? 4 : Math.min(26, row.height * 0.55);
  const bottom = sideLabel ? 4 : Math.min(8, row.height * 0.1);
  const inset = sideLabel ? labelWidth + 14 : 12;
  return {
    sideLabel,
    labelWidth,
    left: row.x + inset,
    top: row.y + header,
    width: Math.max(1, row.width - inset - 8),
    height: Math.max(1, row.height - header - bottom),
  };
}

export function layoutFloorPianoCells(row, cells) {
  if (!cells.length) {
    return [];
  }
  const horizontal = row.width >= row.height;
  const positions = Math.max(...cells.map((c) => c.position)) + 1;
  const cols = horizontal ? positions : 2;
  const rows = horizontal ? 2 : positions;
  const { left, top, width, height } = getFloorPianoFrame(row);
  const slotWidth = width / cols,
    slotHeight = height / rows;
  const size = Math.max(0.001, Math.min(slotWidth, slotHeight) * 0.82);
  // Give every logical slot an equal share of the entire row footprint. Missing
  // cells retain their space, and resizing stretches spacing along either axis.
  return cells.map((cell) => ({
    ...cell,
    size,
    x: left + ((horizontal ? cell.position : cell.lane) + 0.5) * slotWidth - size / 2,
    y: top + ((horizontal ? cell.lane : cell.position) + 0.5) * slotHeight - size / 2,
  }));
}
