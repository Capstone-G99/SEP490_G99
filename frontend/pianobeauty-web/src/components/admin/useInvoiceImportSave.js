import { useRef, useState } from "react";
import { invoiceService } from "../../services/invoiceService.js";
import { salesContractService } from "../../services/salesContractService.js";
import { getInvoiceReconciliationKind } from "../../services/invoiceLifecycle.js";

export function useInvoiceImportSave() {
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const checkpoint = useRef(null);

  async function save(draft, contract, summary) {
    if (busy.current) return null;
    busy.current = true;
    setSaving(true);
    try {
      const matched = getInvoiceReconciliationKind(summary) === "matched";
      let saved = checkpoint.current?.draft === draft ? checkpoint.current.saved : null;
      if (!saved) {
        saved = await invoiceService.save({
          ...draft,
          reconciliationStatus: matched ? "MATCHED" : "DISCREPANCY",
          status: "PendingConfirmation",
          reconciliationSummary: summary,
        }, { requireSync: true });
        checkpoint.current = { draft, saved };
      }
      if (contract) {
        const status = matched ? "PendingConfirmation_Matched" : "PendingConfirmation_Discrepancy";
        await salesContractService.updateStatus(contract.contractId, status, {
          shortageNotes: `Đối chiếu Invoice [${saved.invoiceNo}]: ${summary?.statusText || "Có sai lệch"}`,
          shortageUnits: summary?.shortageCount || 0,
        }, { requireSync: true });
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
