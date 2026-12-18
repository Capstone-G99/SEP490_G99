export const traceLocationLabel = (location) => {
  if (!location) {
    return 'Chưa có vị trí lưu kho';
  }
  const rack =
    location.rack && (/^(ô|kệ)\s/i.test(location.rack) ? location.rack : `Ô ${location.rack}`);
  return (
    [location.zone, location.aisle, rack].filter(Boolean).join(' › ') ||
    (location.locationName !== location.locationCode && location.locationName) ||
    'Vị trí chưa có tên'
  );
};

const isNotFoundStatus = (status) =>
  ['lost', 'khong tim thay', 'bi mat'].includes(
    String(status || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim(),
  );

export function getLocationTraceState(trace, targetId) {
  if (!trace?.enabled) {
    return { outcome: 'not_found', complete: true };
  }
  const locations = new Set(),
    instruments = new Set();
  const steps = trace.steps || [];
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    const locationId = String(step.locationId || '');
    if (!locationId || locations.has(locationId)) {
      return {
        outcome: 'pending',
        complete: false,
        error: 'Vị trí đã được đối chiếu. Vui lòng kiểm tra lại đàn được chọn.',
      };
    }
    locations.add(locationId);
    if (step.observation === 'empty' && index === steps.length - 1) {
      return { outcome: 'not_found', complete: true };
    }
    if (step.observation !== 'instrument' || !step.observedInstrumentId) {
      return { outcome: 'pending', complete: false };
    }
    const id = String(step.observedInstrumentId);
    if (id === String(targetId)) {
      if (index === 0 || index !== steps.length - 1) {
        return {
          outcome: 'pending',
          complete: false,
          error: 'Đàn ban đầu chỉ được xác nhận tìm thấy tại vị trí đối chiếu tiếp theo.',
        };
      }
      return {
        outcome: 'found',
        complete: true,
        foundLocationId: step.locationId,
        foundLocationLabel: step.locationLabel,
      };
    }
    if (instruments.has(id)) {
      return {
        outcome: 'pending',
        complete: false,
        error: 'Đàn này đã được ghi nhận ở một vị trí khác trong chuỗi.',
      };
    }
    instruments.add(id);
    if (!step.expectedLocationId) {
      if (isNotFoundStatus(step.observedInstrumentStatus) && index === steps.length - 1) {
        return {
          outcome: 'replacement_found',
          complete: true,
          foundInstrumentId: step.observedInstrumentId,
          foundInstrumentName: step.observedInstrumentName,
          foundLocationId: step.locationId,
          foundLocationLabel: step.locationLabel,
        };
      }
      return {
        outcome: 'pending',
        complete: false,
        error: 'Đàn được chọn chưa có vị trí lưu kho để đối chiếu tiếp.',
      };
    }
    if (locations.has(String(step.expectedLocationId))) {
      return {
        outcome: 'pending',
        complete: false,
        error: 'Vị trí tiếp theo đã được đối chiếu. Vui lòng kiểm tra lại đàn được chọn.',
      };
    }
    if (
      steps[index + 1] &&
      String(steps[index + 1].locationId) !== String(step.expectedLocationId)
    ) {
      return {
        outcome: 'pending',
        complete: false,
        error: 'Vị trí đối chiếu tiếp theo chưa khớp với hồ sơ của đàn.',
      };
    }
  }
  return { outcome: 'pending', complete: false };
}

export const isInstrumentInspectionComplete = (result, targetId) => {
  if (!['normal', 'wrong_location', 'damaged', 'lost'].includes(result?.conditionStatus)) {
    return false;
  }
  return (
    !['wrong_location', 'lost'].includes(result.conditionStatus) ||
    getLocationTraceState(result.locationTrace, targetId).complete
  );
};
