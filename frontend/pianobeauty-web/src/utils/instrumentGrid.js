const isInstrumentRowPlaceholder = (loc) => loc?.description === '__INSTRUMENT_ROW_PLACEHOLDER__';

export const getInstrumentCellSequence = (loc) => {
  const value = String(loc?.rack || loc?.locationCode || '');
  const matches = value.match(/\d+/g);
  return matches?.length ? Number(matches[matches.length - 1]) : null;
};

export const parseLocationGridPos = (loc) => {
  if (!loc || !loc.description) {
    return null;
  }
  const match = String(loc.description).match(/\[grid:(\d+),([01])\]/);
  if (match) {
    return { row: parseInt(match[1], 10), col: parseInt(match[2], 10) };
  }
  return null;
};

export const getInstrumentGridRows = (cellLocs) => {
  const activeCells = (cellLocs || []).filter(
    (loc) => loc && loc.isActive !== false && !isInstrumentRowPlaceholder(loc),
  );
  if (activeCells.length === 0) {
    return [];
  }

  const hasAnyGridPos = activeCells.some((loc) => parseLocationGridPos(loc) !== null);

  if (!hasAnyGridPos) {
    // Legacy / initial pairing: sorted by sequence
    const sorted = [...activeCells].sort((a, b) => {
      const aSeq = getInstrumentCellSequence(a);
      const bSeq = getInstrumentCellSequence(b);
      if (aSeq !== null && bSeq !== null && aSeq !== bSeq) {
        return aSeq - bSeq;
      }
      return (a.rack || a.locationCode || '').localeCompare(b.rack || b.locationCode || '', 'vi', {
        numeric: true,
      });
    });

    const rows = [];
    for (let i = 0; i < sorted.length; i += 2) {
      rows.push({
        rowIndex: Math.floor(i / 2),
        left: sorted[i] || null,
        right: sorted[i + 1] || null,
      });
    }
    return rows;
  }

  // Explicit grid positions mode
  const cellPositions = new Map();
  const unpositioned = [];

  activeCells.forEach((loc) => {
    const pos = parseLocationGridPos(loc);
    if (pos) {
      cellPositions.set(loc.locationId, pos);
    } else {
      unpositioned.push(loc);
    }
  });

  let maxRow = -1;
  cellPositions.forEach((pos) => {
    if (pos.row > maxRow) {
      maxRow = pos.row;
    }
  });

  unpositioned.forEach((loc, idx) => {
    const row = maxRow + 1 + Math.floor(idx / 2);
    const col = idx % 2;
    cellPositions.set(loc.locationId, { row, col });
  });

  const rowMap = new Map();
  activeCells.forEach((loc) => {
    const pos = cellPositions.get(loc.locationId);
    if (!pos) {
      return;
    }
    if (!rowMap.has(pos.row)) {
      rowMap.set(pos.row, { left: null, right: null });
    }
    const r = rowMap.get(pos.row);
    if (pos.col === 0) {
      r.left = loc;
    } else {
      r.right = loc;
    }
  });

  const sortedRowIndices = Array.from(rowMap.keys()).sort((a, b) => a - b);
  return sortedRowIndices.map((rIdx) => ({
    rowIndex: rIdx,
    left: rowMap.get(rIdx).left,
    right: rowMap.get(rIdx).right,
  }));
};
