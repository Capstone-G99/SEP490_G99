const COLUMN_LABELS = [
  /^NO\.?$/i,
  /^INSTRUMENT$/i,
  /^MAKER$/i,
  /^MODEL\s+NO\.?$/i,
  /^SERIAL\s+NO\.?$/i,
  /^QUANTITY$/i,
  /^YEAR$/i,
  /^ORIGIN$/i,
  /^PRICE$/i,
];

const normalize = (value) =>
  String(value || '')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .trim();

// Keep the PDF's column positions until item cells have been separated. A year
// cell can be empty or contain invalid text without shifting serial/quantity.
export function extractSalesContractPdfLines(textItems) {
  return extractSalesContractPdfRows(textItems).map((row) => row.line);
}

export function extractSalesContractPdfRows(textItems) {
  const items = textItems
    .filter((item) => item.str?.trim() && item.transform)
    .map((item) => ({
      text: normalize(item.str),
      x: item.transform[4],
      y: item.transform[5],
      width: item.width || 0,
      height: item.height || 0,
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows = [];
  for (const item of items) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - item.y) <= 3) {
      row.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  // Each page carries its own header, so different page sizes/scales work too.
  const numberHeader = items.find((item) => COLUMN_LABELS[0].test(item.text));
  const headers =
    numberHeader &&
    COLUMN_LABELS.map((label) =>
      items.find((item) => label.test(item.text) && Math.abs(item.y - numberHeader.y) <= 15),
    );
  const centers = headers?.every(Boolean) ? headers.map((item) => item.x + item.width / 2) : null;
  const boundaries = centers?.slice(1).map((center, index) => (centers[index] + center) / 2);

  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    const line = row.items.map((item) => item.text).join(' ');
    const position = { x: row.items[0].x, y: row.y, height: row.items[0].height };
    if (!boundaries || row.y >= numberHeader.y - 15 || !/^\d+\s/.test(line)) {
      return { ...position, line };
    }

    const cells = Array.from({ length: COLUMN_LABELS.length }, () => []);
    for (const item of row.items) {
      const center = item.x + item.width / 2;
      const column = boundaries.findIndex((boundary) => center < boundary);
      cells[column < 0 ? cells.length - 1 : column].push(item.text);
    }
    // Only item rows use tabs; metadata remains ordinary text for label parsing.
    const alignedLine =
      /^\d+$/.test(cells[0].join(' ')) && cells[1].length
        ? cells.map((cell) => cell.join(' ')).join('\t')
        : line;
    return { ...position, line: alignedLine };
  });
}

export function parseSalesContractPdfRow(line) {
  if (!line.includes('\t')) {
    return null;
  }
  const cells = line.split('\t').map(normalize);
  if (cells.length !== COLUMN_LABELS.length || !/^\d+$/.test(cells[0])) {
    return null;
  }
  const [no, usedInstrument, maker, modelNo, serialNo, quantity, year, origin, price] = cells;
  const priceText = price.replace(/^[¥￥$�]\s*/, '').replace(/,/g, '');
  if (!/^\d+$/.test(quantity) || Number(quantity) <= 0 || !/^\d+(?:\.\d+)?$/.test(priceText)) {
    throw new Error(`Không đọc được số lượng hoặc đơn giá tại dòng ${no} trong PDF.`);
  }
  return {
    no: Number(no),
    usedInstrument,
    condition: 'Used',
    maker,
    modelNo,
    serialNo,
    quantity: Number(quantity),
    // EP-261003 repeats serials in YEAR, including four-digit numeric serials.
    year: /^(19|20)\d{2}$/.test(year) && year !== serialNo ? Number(year) : null,
    origin,
    price: Number(priceText),
  };
}
