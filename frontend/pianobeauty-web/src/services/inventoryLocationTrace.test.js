import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocationTraceState,
  isInstrumentInspectionComplete,
  traceLocationLabel,
} from './inventoryLocationTrace.js';
import { getAuditItemResult } from './inventoryAuditReview.js';

const first = {
  locationId: 1,
  locationLabel: 'Ô 1',
  observation: 'instrument',
  observedInstrumentId: 20,
  expectedLocationId: 2,
};
const second = {
  locationId: 2,
  locationLabel: 'Ô 2',
  observation: 'instrument',
  observedInstrumentId: 30,
  expectedLocationId: 3,
};

test('comparison can follow multiple other pianos and end at an empty location', () => {
  const trace = { enabled: true, steps: [first, second, { locationId: 3, observation: 'empty' }] };
  assert.deepEqual(getLocationTraceState(trace, 10), { outcome: 'not_found', complete: true });
  assert.equal(
    isInstrumentInspectionComplete({ conditionStatus: 'wrong_location', locationTrace: trace }, 10),
    true,
  );
});

test('finding the original piano terminates the chain at its observed location', () => {
  const trace = {
    enabled: true,
    steps: [
      first,
      second,
      { locationId: 3, locationLabel: 'Ô 3', observation: 'instrument', observedInstrumentId: 10 },
    ],
  };
  assert.deepEqual(getLocationTraceState(trace, 10), {
    outcome: 'found',
    complete: true,
    foundLocationId: 3,
    foundLocationLabel: 'Ô 3',
  });
  const result = getAuditItemResult(
    { type: 'INSTRUMENT', instrumentId: 10 },
    {
      instrumentResults: {
        10: {
          conditionStatus: 'wrong_location',
          locationTrace: { ...trace, outcome: 'found' },
        },
      },
    },
  );
  assert.equal(result.status, 'found_elsewhere');
  assert.equal(result.locationTrace.steps.length, 3);
});

test('a Lost piano with no recorded location can be recorded at the audited location as a replacement', () => {
  const trace = {
    enabled: true,
    steps: [
      {
        locationId: 1,
        locationLabel: 'Ô 1',
        observation: 'instrument',
        observedInstrumentId: 30,
        observedInstrumentName: 'U3',
        observedInstrumentStatus: 'Lost',
        expectedLocationId: null,
      },
    ],
  };
  assert.deepEqual(getLocationTraceState(trace, 10), {
    outcome: 'replacement_found',
    complete: true,
    foundInstrumentId: 30,
    foundInstrumentName: 'U3',
    foundLocationId: 1,
    foundLocationLabel: 'Ô 1',
  });
  assert.equal(
    isInstrumentInspectionComplete({ conditionStatus: 'wrong_location', locationTrace: trace }, 10),
    true,
  );
});

test('incomplete observations and pianos without recorded locations are not completed inspections', () => {
  for (const steps of [
    [],
    [first],
    [first, { locationId: 2, observation: '' }],
    [{ ...first, expectedLocationId: null }],
  ]) {
    const trace = { enabled: true, steps };
    assert.equal(getLocationTraceState(trace, 10).complete, false);
    assert.equal(
      isInstrumentInspectionComplete(
        { conditionStatus: 'wrong_location', locationTrace: trace },
        10,
      ),
      false,
    );
  }
});

test('repeated locations, repeated pianos and mismatched continuation are blocked', () => {
  for (const steps of [
    [first, { ...second, locationId: 1 }],
    [first, { ...second, observedInstrumentId: 20 }],
    [{ ...first, expectedLocationId: 1 }],
    [first, { ...second, locationId: 9 }],
    [{ ...first, observedInstrumentId: 10 }],
  ]) {
    const result = getLocationTraceState({ enabled: true, steps }, 10);
    assert.equal(result.complete, false);
    assert.ok(result.error);
  }
});

test('empty original location can be recorded and historical location names do not expose codes', () => {
  assert.equal(
    getLocationTraceState({ enabled: true, steps: [{ locationId: 1, observation: 'empty' }] }, 10)
      .outcome,
    'not_found',
  );
  assert.equal(
    traceLocationLabel({ zone: 'Đàn cơ', aisle: 'Dãy 1', rack: '3', locationCode: 'WL-secret' }),
    'Đàn cơ › Dãy 1 › Ô 3',
  );
  assert.equal(
    traceLocationLabel({ locationCode: 'WL-secret', locationName: 'WL-secret' }),
    'Vị trí chưa có tên',
  );
});
