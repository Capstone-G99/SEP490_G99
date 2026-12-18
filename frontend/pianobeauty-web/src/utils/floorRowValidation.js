export const floorRowNameKey = (name) =>
  String(name ?? '')
    .trim()
    .normalize()
    .toLowerCase();
export const positiveInteger = (value, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value > 0 && value <= max;

export function floorRowError(row, rows = []) {
  const name = String(row.name ?? '').trim();
  if (!name || name.length > 50) {
    return 'Tên dãy phải có từ 1 đến 50 ký tự.';
  }
  if (
    rows.some(
      (other) => other.id !== row.id && floorRowNameKey(other.name) === floorRowNameKey(name),
    )
  ) {
    return `Tên dãy "${name}" đã tồn tại. Vui lòng chọn tên khác.`;
  }
  const savedCount = row.locationIds?.length || 0;
  const maxCount =
    savedCount && row.sourceType !== 'SPARE_PART'
      ? Number.MAX_SAFE_INTEGER
      : Math.max(200, savedCount);
  if (!positiveInteger(row.count, maxCount)) {
    return 'Số ô / số kệ phải là số nguyên từ 1 đến 200. Dãy kệ có sẵn vượt 200 chỉ được giảm số lượng.';
  }
  if (!positiveInteger(row.capacity, 1000)) {
    return 'Sức chứa mỗi kệ phải là số nguyên từ 1 đến 1000.';
  }
  return '';
}
