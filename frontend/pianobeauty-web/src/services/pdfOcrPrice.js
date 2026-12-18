// OCR can read the thousands separator in an integer JPY amount as a dot.
// Keep decimal notation for currencies that use fractional amounts.
export function parseOcrPrice(raw, currency) {
  const text = String(raw ?? '').trim();
  const symbol = text.match(/^[¥￥$Y]/)?.[0];
  const amount = text.replace(/^[¥￥$Y]\s*/, '');
  const yen =
    symbol === '¥' || symbol === '￥' || symbol === 'Y' || (currency === 'JPY' && symbol !== '$');
  if (yen) {
    if (!/^(?:\d+|\d{1,3}(?:[,.]\d{3})+)$/.test(amount)) {
      return null;
    }
    return Number(amount.replace(/[,.]/g, ''));
  }
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amount)) {
    return null;
  }
  return Number(amount.replace(/,/g, ''));
}
