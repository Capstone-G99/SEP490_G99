const fs = require('fs');
let code = fs.readFileSync('frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx', 'utf8');

code = code.replace(
  'const [receivingForm, setReceivingForm] = useState({ supplierId: "", warehouseId: 1, notes: "" });',
  'const [receivingForm, setReceivingForm] = useState({ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "" });'
);

const oldCreate = const createReceiving = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await receivingService.create({
        supplierId: Number(receivingForm.supplierId) || null,
        warehouseId: Number(receivingForm.warehouseId),
        notes: receivingForm.notes.trim() || null,
      });
      setIsReceivingModalOpen(false);
      setReceivingForm({ supplierId: "", warehouseId: 1, notes: "" });
      alert("T?o phi?u ti?p nh?n thành công. Vui lòng chuy?n sang module Kho d? nh?p chi ti?t dàn (s? du?c m? r?ng trong phiên b?n ti?p theo).");
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };;

const newCreate = const createReceiving = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (!receivingForm.batchCode) throw new Error("Vui lòng nh?p Mã Invoice/Lô Hàng");

      const notesArr = [
        receivingForm.invoiceDate ? "Invoice Date: " + receivingForm.invoiceDate : "",
        receivingForm.shipmentDate ? "Shipment Date: " + receivingForm.shipmentDate : "",
        receivingForm.portOfLoading && receivingForm.portOfDischarge ? "Route: " + receivingForm.portOfLoading + " -> " + receivingForm.portOfDischarge : "",
        receivingForm.containerInfo ? "Container: " + receivingForm.containerInfo : "",
        receivingForm.paymentTerms ? "Payment: " + receivingForm.paymentTerms : "",
        receivingForm.notes ? "Notes: " + receivingForm.notes : ""
      ].filter(Boolean);
      
      const combinedNotes = notesArr.join(' | ');

      const batch = await batchService.create({
        batchCode: receivingForm.batchCode,
        supplierId: Number(receivingForm.supplierId) || null,
        source: receivingForm.portOfLoading && receivingForm.portOfDischarge ? receivingForm.portOfLoading + " - " + receivingForm.portOfDischarge : null,
        notes: combinedNotes,
      });

      await receivingService.create({
        supplierId: Number(receivingForm.supplierId) || null,
        warehouseId: Number(receivingForm.warehouseId),
        batchId: batch.batchId,
        notes: "Ti?p nh?n lô hàng " + receivingForm.batchCode,
      });

      setIsReceivingModalOpen(false);
      setReceivingForm({ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "" });
      alert("T?o lô hàng và phi?u ti?p nh?n thành công. Vui lòng chuy?n sang module Kho d? nh?p chi ti?t dàn.");
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };;

code = code.replace(oldCreate, newCreate);
fs.writeFileSync('frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx', code, 'utf8');
console.log('Done');
