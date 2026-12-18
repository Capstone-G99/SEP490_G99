if (import.meta.env.DEV) {
  import('react-grab');
}

// Automatically clear legacy mock & test data from localStorage
try {
  const PROC_CLEAN_V4 = 'pb_procurement_clean_20261026_v4';
  if (!localStorage.getItem(PROC_CLEAN_V4)) {
    localStorage.removeItem('pb_sales_contracts');
    localStorage.removeItem('pb_commercial_invoices');
    localStorage.removeItem('pb_custom_receivings');
    localStorage.removeItem('pb_repair_outbound_records');
    localStorage.removeItem('warehouse_depleted_containers');
    localStorage.removeItem('spare_parts_purchase_note');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('pb_invoice_receiving_draft_') ||
          k.startsWith('pb_receiving_draft_') ||
          k.startsWith('payment_note_') ||
          k.startsWith('repair_picking_slip_') ||
          k.startsWith('inventory_audits_'))
      ) {
        localStorage.removeItem(k);
      }
    }
    if (typeof window !== 'undefined' && window.indexedDB) {
      window.indexedDB.deleteDatabase('pianobeauty-original-documents');
    }
    localStorage.setItem(PROC_CLEAN_V4, 'true');
  }
} catch (e) {
  // Ignore in case localStorage access is restricted
}

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
