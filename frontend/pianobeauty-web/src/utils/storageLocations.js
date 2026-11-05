// Missing occupancy data must never make an occupied shelf look available.
export const isEmptyInstrumentLocation = location => location.isActive !== false
  && String(location.locationType || '').toUpperCase() === 'INSTRUMENT'
  && location.instrumentCount != null && Number(location.instrumentCount) === 0;

export const availableInstrumentLocations = (locations, selectedIds = []) => {
  const selected = new Set(selectedIds.filter(Boolean).map(String));
  return locations.filter(location => isEmptyInstrumentLocation(location)
    && !selected.has(String(location.locationId)));
};
