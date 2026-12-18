import { jsPDF } from 'jspdf';

export const importImageExtensions = '.png,.jpg,.jpeg';

export function isImportImage(file) {
  return /\.(png|jpe?g)$/i.test(file.name);
}

export async function prepareImportPdf(file) {
  if (!isImportImage(file)) {
    if (
      (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') ||
      (await file.slice(0, 5).text()) !== '%PDF-'
    ) {
      throw new Error('Vui lòng chọn file PDF, PNG hoặc JPG hợp lệ.');
    }
    return file;
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const format = /\.png$/i.test(file.name) ? 'PNG' : 'JPEG';
  const valid =
    format === 'PNG'
      ? [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => data[index] === byte)
      : data[0] === 255 && data[1] === 216 && data[2] === 255;
  if (!valid) {
    throw new Error('Ảnh scan không hợp lệ hoặc không đúng định dạng đã chọn.');
  }

  const pdf = new jsPDF({ unit: 'pt', compress: true });
  const { width, height } = pdf.getImageProperties(data);
  const scale = Math.min(595 / Math.min(width, height), 14400 / Math.max(width, height));
  const size = [width * scale, height * scale];
  pdf.addPage(size, width > height ? 'landscape' : 'portrait');
  pdf.deletePage(1);
  pdf.addImage(data, format, 0, 0, ...size);
  const pdfFile = new File([pdf.output('blob')], file.name.replace(/\.[^.]+$/, '.pdf'), {
    type: 'application/pdf',
  });
  pdfFile.importSourceImage = file;
  return pdfFile;
}
