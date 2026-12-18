import test from 'node:test';
import assert from 'node:assert/strict';
import { findOcrGrid } from './pdfOcrGrid.js';
import { hasGridHeadings, readOcrTable } from './pdfOcrTable.js';

test('a ruled heading keeps left-aligned cells and blank years in their printed columns', () => {
  const width = 600,
    height = 540;
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  const dividers = [10, 50, 150, 220, 290, 365, 420, 470, 520, 590];
  for (let y = 40; y <= 65; y++) {
    for (let x = 10; x <= 590; x++) {
      if (y === 40 || y === 65 || dividers.includes(x))
        pixels.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
  }
  const grid = findOcrGrid({
    width,
    height,
    getContext: () => ({ getImageData: () => ({ data: pixels }) }),
  });
  assert.deepEqual(grid.dividers, dividers);
  const blocks = (texts, y) => [
    {
      paragraphs: [
        {
          lines: [
            {
              words: texts.flatMap((text, i) =>
                text
                  ? [
                      {
                        text,
                        confidence: 91,
                        bbox: { x0: dividers[i] + 1, x1: dividers[i] + 14, y0: y, y1: y + 6 },
                      },
                    ]
                  : [],
              ),
            },
          ],
        },
      ],
    },
  ];
  assert.equal(
    hasGridHeadings(blocks(['', '', 'MAKER', '', 'SERIAL', 'QUANTITY'], 52), grid),
    true,
  );
  assert.equal(hasGridHeadings(blocks(['', '', 'Seller', '', 'Date', 'Buyer'], 52), grid), false);
  const data = blocks(['1', 'PIANO', 'KORG', 'LP380', '00172', '1', '', 'JPN', '¥7,000'], 20);
  const { rows } = readOcrTable(data, [], grid);
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [rows[0].item.serialNo, rows[0].item.year, rows[0].item.price],
    ['00172', null, 7000],
  );
});
