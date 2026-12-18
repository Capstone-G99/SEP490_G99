import { getInstrumentCellSequence } from './instrumentGrid.js';

export const arrangementNameKey = (value) =>
  String(value || '')
    .trim()
    .toUpperCase();

export function orderArrangementCells(cells) {
  return [...cells].sort((a, b) => {
    const sequenceA = getInstrumentCellSequence(a) ?? Number.MAX_SAFE_INTEGER;
    const sequenceB = getInstrumentCellSequence(b) ?? Number.MAX_SAFE_INTEGER;
    return (
      sequenceA - sequenceB ||
      a.locationCode.localeCompare(b.locationCode, 'vi', { numeric: true }) ||
      a.locationId - b.locationId
    );
  });
}

function move(from, to) {
  return { instrument: from.instrument, from, to };
}

export function planManualArrangement(source, target) {
  if (
    !source?.instrument ||
    !target ||
    source.blocked ||
    target.blocked ||
    source.locationId === target.locationId ||
    arrangementNameKey(source.zone) !== arrangementNameKey(target.zone) ||
    arrangementNameKey(source.aisle) !== arrangementNameKey(target.aisle)
  ) {
    return [];
  }
  return target.instrument ? [move(source, target), move(target, source)] : [move(source, target)];
}

// Pair original occupied cells in order with their closest remaining original vacancy.
export function planSmartArrangement(cells) {
  const positions = orderArrangementCells(cells).map((cell, index) => ({ cell, index }));
  const empty = positions.filter(({ cell }) => !cell.blocked && !cell.instrument);
  const moves = [];
  for (const { cell, index } of positions) {
    if (empty.length === 0) {
      break;
    }
    if (cell.blocked || !cell.instrument) {
      continue;
    }
    let nearest = 0;
    for (let candidate = 1; candidate < empty.length; candidate++) {
      if (Math.abs(empty[candidate].index - index) < Math.abs(empty[nearest].index - index)) {
        nearest = candidate;
      }
    }
    const [target] = empty.splice(nearest, 1);
    moves.push(move(cell, target.cell));
  }
  return moves;
}
