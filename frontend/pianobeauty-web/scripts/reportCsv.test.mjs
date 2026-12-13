import test from 'node:test';
import assert from 'node:assert/strict';
import { reportCsvCell } from '../src/api/reportCsv.js';

for (const value of ['=1+1', '+SUM(1,1)', '-1+2', '@SUM(1,1)', '  =1+1', '\t=1+1', '\r=1+1', '\n=1+1']) {
  test(`formula-like string is inert: ${JSON.stringify(value)}`, () => assert.equal(reportCsvCell(value), `"'${value}"`));
}
test('numeric negative remains a number representation', () => assert.equal(reportCsvCell(-12.5), '"-12.5"'));
test('Vietnamese, quotes and embedded newline retain CSV escaping', () => assert.equal(reportCsvCell('Đàn, "mới"\nDòng 2'), '"Đàn, ""mới""\nDòng 2"'));
test('missing value is an empty cell', () => assert.equal(reportCsvCell(null), '""'));
