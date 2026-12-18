// Locate a boxed nine-column heading. Use the actual dividers because the
// printed values can be left-aligned very close to a column edge.
export function findOcrGrid(canvas) {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  function dark(x, y) {
    const i = (y * width + x) * 4;
    return Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 135;
  }
  const rules = [];
  for (let y = 0; y < height; y++) {
    let count = 0;
    for (let x = 0; x < width; x += 4) {
      if (dark(x, y)) {
        count++;
      }
    }
    if (count * 4 < width * 0.65) {
      continue;
    }
    const last = rules.at(-1);
    if (last && last.end === y - 1) {
      last.end = y;
    } else {
      rules.push({ start: y, end: y });
    }
  }
  for (let i = 1; i < rules.length; i++) {
    const top = rules[i - 1].end + 1,
      bottom = rules[i].start;
    const span = bottom - top;
    if (span < 8 || span > height * 0.08) {
      continue;
    }
    const dividers = [];
    let start = null;
    for (let x = 0; x <= width; x++) {
      let hits = 0;
      if (x < width) {
        for (let y = top; y < bottom; y++) {
          if (dark(x, y)) {
            hits++;
          }
        }
      }
      if (hits >= span * 0.85) {
        start ??= x;
      } else if (start !== null) {
        dividers.push((start + x - 1) / 2);
        start = null;
      }
    }
    if (dividers.length !== 10) {
      continue;
    }
    return {
      dividers,
      top,
      bottom: rules[i].end + 1,
      end: rules.length === i + 2 ? rules[i + 1].start : height,
    };
  }
  return null;
}
