import test from 'node:test';
import assert from 'node:assert/strict';
import { statisticsInstrumentName } from './dashboardPresentation.js';

test('removes imported quantity while retaining the instrument serial', () => {
  assert.equal(
    statisticsInstrumentName(
      { serialNumber: '10100' },
      { modelName: 'EL500 10100 1' },
      { brandName: 'YAMAHA' },
    ),
    'YAMAHA EL500 10100',
  );
  assert.equal(
    statisticsInstrumentName(
      { serialNumber: 'E088208' },
      { modelName: 'CA9500GP E088208 1' },
      { brandName: 'KAWAI' },
    ),
    'KAWAI CA9500GP E088208',
  );
});

test('does not strip numeric model suffixes or another instrument serial', () => {
  assert.equal(
    statisticsInstrumentName(
      { serialNumber: '10100' },
      { modelName: 'Stage 1' },
      { brandName: 'Nord' },
    ),
    'Nord Stage 1',
  );
  assert.equal(
    statisticsInstrumentName(
      { serialNumber: '10100' },
      { modelName: 'EL500 27300 1' },
      { brandName: 'YAMAHA' },
    ),
    'YAMAHA EL500 27300 1',
  );
  assert.equal(
    statisticsInstrumentName({ modelName: 'Stage 1', brandName: 'Nord' }),
    'Nord Stage 1',
  );
});

test('serial punctuation is treated literally and API fields can supply names', () => {
  assert.equal(
    statisticsInstrumentName({
      serialNumber: 'SN.1',
      modelName: 'Model SN.1 1',
      brandName: 'Brand',
    }),
    'Brand Model SN.1',
  );
  assert.equal(
    statisticsInstrumentName({
      serialNumber: 'SN.1',
      modelName: 'Model SNX1 1',
      brandName: 'Brand',
    }),
    'Brand Model SNX1 1',
  );
});
