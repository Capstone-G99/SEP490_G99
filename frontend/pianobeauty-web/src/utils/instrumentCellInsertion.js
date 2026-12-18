// Work with the displayed row order: persisted row indices may contain gaps.
// A missing slot is reusable; an existing location remains a slot even when
// it currently contains no instrument.
export function planInstrumentCellInsertion(gridRows, targetLocationId, direction) {
  if (!['ABOVE', 'BELOW'].includes(direction)) {
    return null;
  }
  const rows = [...gridRows].sort((a, b) => a.rowIndex - b.rowIndex);
  const index = rows.findIndex((row) =>
    [row.left, row.right].some((loc) => loc && String(loc.locationId) === String(targetLocationId)),
  );
  if (index < 0) {
    return null;
  }
  const target = rows[index];
  const col = String(target.left?.locationId) === String(targetLocationId) ? 0 : 1;
  const neighbor = rows[index + (direction === 'ABOVE' ? -1 : 1)];
  const reuseRow = Boolean(neighbor && !(col === 0 ? neighbor.left : neighbor.right));
  const rowIndex = reuseRow ? neighbor.rowIndex : target.rowIndex + (direction === 'BELOW' ? 1 : 0);
  return {
    rowIndex,
    col,
    reuseRow,
    rows: rows.map((row) => ({
      ...row,
      rowIndex: !reuseRow && row.rowIndex >= rowIndex ? row.rowIndex + 1 : row.rowIndex,
    })),
  };
}
