// Keep every part of the page. A gap between two detected lines can contain
// a line the parser missed, so it gets its own band when it is large enough.
export function getPdfComparisonBands(rows) {
  const located = [];
  const positioned = rows
    .filter(
      (row) =>
        row.method !== 'manual' &&
        Number.isFinite(row.sourcePosition) &&
        row.sourcePosition > 0 &&
        row.sourcePosition < 1,
    )
    .sort((a, b) => a.sourcePosition - b.sourcePosition);
  for (const row of positioned) {
    if (row.sourcePosition !== located.at(-1)?.sourcePosition) {
      located.push(row);
    }
  }
  const matched = new Set(located);
  const unlocated = rows.filter((row) => row.method !== 'manual' && !matched.has(row));
  const manual = rows.filter((row) => row.method === 'manual').sort((a, b) => a.id - b.id);

  const gaps = located
    .slice(1)
    .map((row, index) => row.sourcePosition - located[index].sourcePosition)
    .sort((a, b) => a - b);
  const radius = Math.min(0.025, (gaps[Math.floor(gaps.length / 2)] ?? 0.028) * 0.75);
  const bands = [];
  let end = 0;
  for (const [index, row] of located.entries()) {
    const center = row.sourcePosition;
    const previous = located[index - 1]?.sourcePosition ?? 0;
    const next = located[index + 1]?.sourcePosition ?? 1;
    const start = Math.max((center + previous) / 2, center - radius);
    if (start - end > 1e-7) {
      bands.push({ start: end, end: start });
    }
    end = Math.min((center + next) / 2, center + radius);
    bands.push({ row, center, start, end });
  }
  // Keep supplemental rows with the data instead of below the PDF footer.
  const supplemental = [...unlocated, ...manual].map((row) => ({ row }));
  const beforeFooter = manual.length > 0 && located.length > 0;
  if (beforeFooter) bands.push(...supplemental);
  if (end < 1) {
    bands.push({ start: end, end: 1 });
  }
  if (!beforeFooter) bands.push(...supplemental);
  return bands;
}
