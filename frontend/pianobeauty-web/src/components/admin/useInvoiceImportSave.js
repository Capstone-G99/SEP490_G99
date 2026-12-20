import { importReviewIssue, withoutPdfReview } from '../../services/pdfImportReview.js';
import { useRef, useState } from 'react';
import { invoiceService } from '../../services/invoiceService.js';
import { salesContractService } from '../../services/salesContractService.js';
import { getInvoiceReconciliationKind } from '../../services/invoiceLifecycle.js';

export function useInvoiceImportSave() {
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const checkpoint = useRef(null);

  async function save(draft, contract, summary, originalFile) {
    const issue = importReviewIssue(draft);
    if (issue) {
      throw new Error(issue);
    }
    if (busy.current) {
      return null;
    }
    busy.current = true;
    setSaving(true);
    try {
      const matched = getInvoiceReconciliationKind(summary) === 'matched';
      if (checkpoint.current?.draft !== draft) {
        const saved = await invoiceService.save(
          {
            ...withoutPdfReview(draft),
            reconciliationStatus: matched ? 'MATCHED' : 'DISCREPANCY',
            status: 'PendingConfirmation',
            reconciliationSummary: summary,
          },
          { requireSync: true },
        );
        checkpoint.current = { draft, saved, fileUploaded: false };
      }
      const state = checkpoint.current;
      const { saved } = state;
      if (originalFile && !state.fileUploaded) {
        try {
          await invoiceService.saveOriginalFile(saved.invoiceId, originalFile);
        } catch (error) {
          const detail = error?.response?.data?.error?.message || error?.message;
          throw new Error(`Chưa lưu được file gốc${detail ? `: ${detail}` : ''}. Bạn có thể bấm lưu để thử lại.`, { cause: error });
        }
        state.fileUploaded = true;
      }
      if (contract) {
        const status = matched ? 'PendingConfirmation_Matched' : 'PendingConfirmation_Discrepancy';
        await salesContractService.updateStatus(
          contract.contractId,
          status,
          {
            shortageNotes: `Đối chiếu Invoice [${saved.invoiceNo}]: ${summary?.statusText || 'Có sai lệch'}`,
            shortageUnits: summary?.shortageCount || 0,
          },
          { requireSync: true },
        );
      }
      checkpoint.current = null;
      return saved;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { save, saving };
}
