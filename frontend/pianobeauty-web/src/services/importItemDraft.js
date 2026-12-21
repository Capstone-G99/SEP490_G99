import { detectItemCategory } from './contractItemCategory.js';

export function manualFieldEditable(category, field) {
  if (category === 'ACCESSORY') return ['usedInstrument', 'quantity', 'price'].includes(field);
  return category !== 'PIANO' || field !== 'quantity';
}

export const isPianoBench = item => /\bPIANO\s+BENCH\b/i.test(item.usedInstrument || '');

export function contractCondition(item, row) {
  if (isPianoBench(item) && !row?.conditionSelected) return '';
  return ['Used', 'New'].includes(item.condition) ? item.condition : '';
}

export function isImportPiano(item, row) {
  const category = row?.manualCategory || item.category;
  if (category === 'PIANO' || category === 'ACCESSORY') return category === 'PIANO';
  if (row?.conditionSelected) return Boolean(contractCondition(item, row));
  return Boolean(contractCondition(item, row)) && detectItemCategory(item) === 'PIANO';
}

export function normalizeImportQuantity(item, row) {
  return isImportPiano(item, row) && item.quantity !== 1 ? { ...item, quantity: 1 } : item;
}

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
  'condition',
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
  if (field === 'condition' && manual && text !== 'Used' && text !== 'New') {
    return { error: 'Chọn tình trạng đàn.' };
  }
  if (!text && (field === 'usedInstrument' || (manual && manualImportRequiredFields.includes(field)))) {
    return { error: `Nhập ${pianoFields[field].toLowerCase()}.` };
  }
  return { value: text };
}

export function getImportItemTotals(items) {
  // Explicit null marks an unread quantity in a PDF draft. Legacy items may omit quantity.
  const quantity = (item) => (item.quantity === null ? 0 : Number(item.quantity || 1));
  const totalAmount = items.reduce((sum, it) => sum + Number(it.price || 0) * quantity(it), 0);
  const totalUnits = items.reduce(
    (sum, it) =>
      it.category === 'ACCESSORY' || /bench|ghế|phụ kiện|accessory/i.test(it.usedInstrument) ? sum : sum + quantity(it),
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
  const conditions = new Set(items.filter(item => item.category !== 'ACCESSORY').map(item => item.condition || 'Used'));
  return conditions.size > 1 ? 'Mixed' : conditions.values().next().value ?? 'Used';
}

export function editImportItem(draft, index, field, value) {
  const category = draft.pdfReview?.rows[index]?.manualCategory;
  if (!manualFieldEditable(category, field)) return draft;
  const rows = draft.pdfReview?.rows;
  const row = rows?.[index];
  const original = draft.items[index];
  if (field === 'quantity' && isImportPiano(original, row)) return draft;
  const edited = { ...original, [field]: value, manuallyReviewed: true };
  if (field === 'usedInstrument' && isPianoBench(edited)) edited.condition = '';
  const selectsCondition = field === 'condition' && (!('invoiceDate' in draft) || category === 'PIANO');
  const updatedRow = selectsCondition ? { ...row, conditionSelected: Boolean(value) } : row;
  if (field === 'quantity' && !edited.category && isImportPiano(edited, row)) edited.category = 'ACCESSORY';
  const items = draft.items.map((item, i) =>
    i === index ? normalizeImportQuantity(edited, updatedRow) : item,
  );
  const next = { ...draft, items, ...getImportItemTotals(items) };
  if (row && selectsCondition) {
    next.pdfReview = {
      ...draft.pdfReview,
      rows: rows.map((row, i) => i === index ? updatedRow : row),
    };
  }
  if (rows?.[index]?.pendingAddition) return next;
  if (field === 'condition' && 'condition' in draft) {
    next.condition = getImportItemCondition(
      items.filter((_, itemIndex) => !rows?.[itemIndex]?.pendingAddition),
    );
  }
  return markImportChanges(next, rows?.[index]?.page);
}
