import { changeImportRow } from './pdfImportReview.js';
import { getImportItemTotals } from './importItemDraft.js';

export function changeInvoiceDraftRow(draft, removeIndex) {
  if (draft.pdfReview) {
    const page =
      removeIndex == null
        ? (draft.pdfReview.rows.at(-1)?.page ?? draft.pdfReview.pages.at(-1).number)
        : draft.pdfReview.rows[removeIndex].page;
    return changeImportRow(draft, page, removeIndex);
  }
  const items =
    removeIndex == null
      ? [
          ...draft.items,
          {
            usedInstrument: '',
            maker: '',
            modelNo: '',
            serialNo: '',
            condition: 'Used',
            year: null,
            origin: '',
            quantity: null,
            price: null,
            manuallyReviewed: true,
          },
        ]
      : draft.items.filter((_, index) => index !== removeIndex);
  return { ...draft, items, ...getImportItemTotals(items) };
}
