export const hasDeliveryCoordinates = (point) =>
  typeof point?.latitude === 'number' &&
  typeof point?.longitude === 'number' &&
  Number.isFinite(point.latitude) &&
  Number.isFinite(point.longitude) &&
  Math.abs(point.latitude) <= 90 &&
  Math.abs(point.longitude) <= 180;

export const composeDeliveryAddress = (address, details) =>
  [address?.trim(), details?.trim()].filter(Boolean).join(', ');

export function getDeliveryMapUrl(point) {
  if (!hasDeliveryCoordinates(point)) {
    return null;
  }
  const params = new URLSearchParams({ api: '1', query: `${point.latitude},${point.longitude}` });
  return `https://www.google.com/maps/search/?${params}`;
}
