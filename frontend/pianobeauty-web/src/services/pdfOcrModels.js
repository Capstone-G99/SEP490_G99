const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toUpperCase();
const ambiguous = (value) =>
  normalize(value)
    .replace(/[O0]/g, '0')
    .replace(/[I1L|!]/g, '1')
    .replace(/[S5]/g, '5')
    .replace(/[B8]/g, '8');

export function suggestOcrModels(rows, brands = [], models = []) {
  for (const row of rows) {
    const brand = brands.find((b) => normalize(b.brandName) === normalize(row.item.maker));
    if (!brand) {
      continue;
    }
    const available = models.filter((m) => m.brandId === brand.brandId && m.isActive !== false);
    const cell = row.cells.modelNo;
    if (!cell || available.some((m) => normalize(m.modelName) === normalize(row.item.modelNo))) {
      continue;
    }
    const readings = [cell.text, cell.alternative?.text].filter(Boolean);
    cell.suggestions = [
      ...new Set(
        available
          .filter((m) => readings.some((text) => ambiguous(text) === ambiguous(m.modelName)))
          .map((m) => m.modelName),
      ),
    ];
    if (cell.suggestions.length) {
      row.reviewFields = [...new Set([...row.reviewFields, 'modelNo'])];
    }
  }
  return rows;
}
