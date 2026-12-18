import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeDeliveryAddress,
  getDeliveryMapUrl,
  hasDeliveryCoordinates,
} from './deliveryAddress.js';

test('address includes apartment and entrance directions without losing the base address', () => {
  assert.equal(
    composeDeliveryAddress(' 120 Nguyễn Trãi ', ' Căn hộ A12, nhận tại cổng sau '),
    '120 Nguyễn Trãi, Căn hộ A12, nhận tại cổng sau',
  );
  assert.equal(composeDeliveryAddress('120 Nguyễn Trãi', ' '), '120 Nguyễn Trãi');
});

test('delivery map opens the exact saved coordinates, including zero', () => {
  const url = new URL(getDeliveryMapUrl({ latitude: 10.776, longitude: 106.703 }));
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.searchParams.get('api'), '1');
  assert.equal(url.searchParams.get('query'), '10.776,106.703');
  assert.equal(
    new URL(getDeliveryMapUrl({ latitude: 0, longitude: 0 })).searchParams.get('query'),
    '0,0',
  );
});

test('missing or invalid coordinates do not generate misleading map links', () => {
  for (const point of [
    null,
    {},
    { latitude: null, longitude: null },
    { latitude: '', longitude: '' },
    { latitude: 91, longitude: 106 },
    { latitude: 10, longitude: 181 },
    { latitude: NaN, longitude: 106 },
  ]) {
    assert.equal(hasDeliveryCoordinates(point), false);
    assert.equal(getDeliveryMapUrl(point), null);
  }
});
