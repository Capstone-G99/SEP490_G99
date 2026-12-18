import { getExpectedQuantity, isInspectionResultValid } from './inventoryInspectionRules.js';
import { isInstrumentInspectionComplete } from './inventoryLocationTrace.js';

const hasQuantity = (value) =>
  value !== null &&
  value !== undefined &&
  String(value).trim() !== '' &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0;

export function getInventoryInspectionProgress(locations, instruments, containers, summaries) {
  let totalChecks = 0,
    completedChecks = 0,
    completedLocations = 0;
  let instrumentCount = 0,
    accessoryCount = 0,
    containerCount = 0;
  const byLocation = {};
  for (const location of locations) {
    let total = 0,
      completed = 0;
    for (const item of location.instrumentItems || []) {
      total++;
      instrumentCount++;
      if (
        isInstrumentInspectionComplete(
          instruments[item.instrumentId || item.id],
          item.instrumentId || item.id,
        )
      ) {
        completed++;
      }
    }
    for (const [items, isAccessory] of [
      [location.accessoryItems || [], true],
      [location.containerItems || [], false],
    ]) {
      for (const item of items) {
        total++;
        if (isAccessory) {
          accessoryCount++;
        } else {
          containerCount++;
        }
        const result = containers[isAccessory ? item.accessoryId || item.id : item.containerId];
        if (isInspectionResultValid(result, getExpectedQuantity(item), isAccessory)) {
          completed++;
        }
      }
    }
    if (location.locationType === 'SPARE_PART') {
      total++;
      if (hasQuantity(summaries[location.locationId]?.actualContainerCount)) {
        completed++;
      }
    }
    const isComplete = completed === total;
    byLocation[String(location.locationId)] = { total, completed, isComplete };
    totalChecks += total;
    completedChecks += completed;
    if (isComplete) {
      completedLocations++;
    }
  }
  return {
    byLocation,
    totalChecks,
    completedChecks,
    completedLocations,
    instrumentCount,
    accessoryCount,
    containerCount,
    percent: totalChecks
      ? Math.round((completedChecks * 100) / totalChecks)
      : locations.length
        ? 100
        : 0,
  };
}
