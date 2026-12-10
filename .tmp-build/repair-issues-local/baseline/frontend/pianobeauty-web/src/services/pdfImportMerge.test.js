import test from "node:test";
import assert from "node:assert/strict";
import {changeImportRow, importReviewIssue, markImportPage, mergeImportOcrPage, withoutPdfReview} from "./pdfImportReview.js";
import {editImportItem} from "./importItemDraft.js";

test("OCR page retries preserve edits and deleted rows, keep page order and recalculate totals", () => {
  const item = {no: 1, usedInstrument: "PIANO", serialNo: "001", quantity: 1, price: 2};
  const result = {rows: [item, {...item, no: 2, serialNo: "002"}].map(item => ({
    item, cells: {}, reviewFields: ["serialNo"],
  }))};
  const draft = {items: [item], pdfReview: {nextId: 2,
    pages: [{number: 1, status: "pending"}, {number: 2, status: "read"}], rows: [{page: 2, id: 1, method: "text"}]}};
  let next = mergeImportOcrPage(draft, 1, result);
  assert.equal(next.totalAmount, 6);
  const ids = next.pdfReview.rows.map(r => r.id);
  next = editImportItem(next, 0, "serialNo", "0001");
  next = editImportItem(next, 0, "quantity", 3);
  next = changeImportRow(next, 1, 1);
  next = mergeImportOcrPage(next, 1, result);
  assert.deepEqual(next.items.map(i => i.serialNo), ["0001","001"]);
  assert.deepEqual(next.pdfReview.rows.map(r => r.id), [ids[0], ids[2]]);
  assert.equal(next.totalAmount, 8);
  assert.match(importReviewIssue(next), /trang 1/);
  assert.equal(importReviewIssue(markImportPage(next, 1, "reviewed")), "");
  assert.ok(!("pdfReview" in withoutPdfReview(next)));
  const failed = mergeImportOcrPage(next, 1, {rows: [], warning: "Lỗi trang"});
  assert.deepEqual(failed.items, next.items);
  assert.equal(failed.pdfReview.pages[0].reason, "Lỗi trang");
});

test("OCR fills missing text fields and matches a manually entered serial without duplicating it", () => {
  const item = {no: 1, usedInstrument: "PIANO", serialNo: "001", quantity: null, price: 0};
  let draft = {items: [item], pdfReview: {nextId: 2, pages: [{number: 1, status: "read"}],
    rows: [{id: 1, page: 1, method: "text"}]}};
  draft = changeImportRow(draft, 1);
  draft = editImportItem(draft, 1, "serialNo", "002");
  draft = mergeImportOcrPage(draft, 1, {rows: [{item: {...item, quantity: 1, price: 10}},
    {item: {...item, no: 2, serialNo: "002"}}]});
  assert.equal(draft.items.length, 2);
  assert.equal(draft.items[0].price, 0);
  assert.equal(draft.items[0].quantity, 1);
  assert.equal(draft.pdfReview.rows[1].method, "manual");
});
