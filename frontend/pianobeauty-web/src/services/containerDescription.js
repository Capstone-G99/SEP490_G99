// A summary row can contain both the container description and its monetary total.
export function stripContainerTotal(value) {
  return String(value ?? "")
    .replace(/\s*(?:GRAND\s+)?TOTAL\s*[:：]\s*(?=[¥￥$€£\d]|JPY\b|USD\b|EUR\b|VND\b)[\s\S]*$/i, "")
    .trim();
}
