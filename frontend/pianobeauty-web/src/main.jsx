if (import.meta.env.DEV) {
  import("react-grab");
}

// Automatically clear legacy mock & test data from localStorage
try {
  localStorage.removeItem("pb_sales_contracts");
  localStorage.removeItem("pb_commercial_invoices");
  localStorage.removeItem("pb_repair_outbound_records");
  const RESET_OUTBOUND_KEY = "pb_reset_outbound_20261022";
  if (!localStorage.getItem(RESET_OUTBOUND_KEY)) {
    localStorage.removeItem("pb_repair_outbound_orders");
    localStorage.setItem(RESET_OUTBOUND_KEY, "true");
  }
  localStorage.removeItem("warehouse_depleted_containers");
  localStorage.removeItem("pb_custom_receivings");
  localStorage.removeItem("spare_parts_purchase_note");
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && (k.startsWith("repair_picking_slip_") || k.startsWith("inventory_audits_") || k.startsWith("payment_note_"))) {
      localStorage.removeItem(k);
    }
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
