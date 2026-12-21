export const pianoFields = {
  usedInstrument: 'Loại đàn',
  condition: 'Tình trạng',
  maker: 'Hãng',
  modelNo: 'Model',
  serialNo: 'Serial',
  year: 'Năm',
  origin: 'Xuất xứ',
  quantity: 'Số lượng',
  price: 'Đơn giá',
};

export const manualImportRequiredFields = [
  'maker',
  'modelNo',
  'usedInstrument',
  'serialNo',
];

export function parseItemEdit(field, input, manual = false) {
  const text = input.trim();
  if (field === 'year') {
    if (!text) {
      return { value: null };
    }
    if (!/^[1-9]\d{3}$/.test(text)) {
      return { error: 'Nhập năm gồm 4 chữ số.' };
    }
    return { value: Number(text) };
  }
  if (field === 'quantity') {
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1) {
      return { error: 'Nhập số lượng nguyên lớn hơn 0.' };
    }
    return { value: Number(text) };
  }
  if (field === 'price') {
    if (!/^\d+(\.\d+)?$/.test(text) || !Number.isFinite(Number(text))) {
      return { error: 'Nhập đơn giá bằng số, từ 0 trở lên.' };
    }
    return { value: Number(text) };
  }
  if (!text && (field === 'usedInstrument' || (manual && manualImportRequiredFields.includes(field)))) {
    return { error: `Nhập ${pianoFields[field].toLowerCase()}.` };
  }
  return { value: text };
}

export function isImportPiano(item) {
  return item.condition === 'New' || item.condition === 'Used';
}

export function normalizeImportItem(item) {
  return isImportPiano(item)
    ? { ...item, category: 'PIANO', quantity: 1 }
    : { ...item, category: 'ACCESSORY', condition: '' };
}

export function readImportCondition(text) {
  if (/\bNEW\b|mới/i.test(text)) return 'New';
  if (/\bUSED\b|cũ/i.test(text)) return 'Used';
  return '';
}

export function normalizeDetectedImportItem(item, condition) {
  const selected = detectItemCategory({ ...item, category: undefined, quantity: 1, qty: 1 }) === 'PIANO'
    ? condition ?? item.condition
    : '';
  return normalizeImportItem({ ...item, condition: selected });
}

export function getImportItemTotals(items) {
  // Explicit null marks an unread quantity in a PDF draft. Legacy items may omit quantity.
  const quantity = (item) => (item.quantity === null ? 0 : Number(item.quantity || 1));
  const totalAmount = items.reduce((sum, it) => sum + Number(it.price || 0) * quantity(it), 0);
  const totalUnits = items.reduce(
    (sum, it) =>
      (it.category ? it.category === 'PIANO' : !/bench|ghế|phụ kiện|accessory/i.test(it.usedInstrument))
        ? sum + quantity(it)
        : sum,
    0,
  );
  return {
    totalAmount,
    totalUnits: totalUnits || items.reduce((sum, it) => sum + quantity(it), 0),
  };
}

export function markImportChanges(draft, pageNumber) {
  const next = { ...draft, importChangesPending: true };
  if (draft.pdfReview && pageNumber != null) {
    next.pdfReview = {
      ...draft.pdfReview,
      pages: draft.pdfReview.pages.map((page) =>
        page.number === pageNumber ? { ...page, status: 'pending' } : page,
      ),
    };
  }
  return next;
}

export function getImportItemCondition(items) {
  const conditions = new Set(items.filter(isImportPiano).map((item) => item.condition));
  return conditions.size > 1 ? 'Mixed' : conditions.values().next().value ?? 'Used';
}

export function editImportItem(draft, index, field, value) {
  const items = draft.items.map((item, i) =>
    i === index ? normalizeImportItem({ ...item, [field]: value, manuallyReviewed: true }) : item,
  );
  const next = { ...draft, items, ...getImportItemTotals(items) };
  const rows = draft.pdfReview?.rows;
  if (rows?.[index]?.pendingAddition) return next;
  if (field === 'condition' && 'condition' in draft) {
    next.condition = getImportItemCondition(
      items.filter((_, itemIndex) => !rows?.[itemIndex]?.pendingAddition),
    );
  }
  return markImportChanges(next, rows?.[index]?.page);
}
import { detectItemCategory } from './contractItemCategory.js';
