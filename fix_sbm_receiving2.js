const fs = require('fs');
const path = require('path');

const jsxPath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(jsxPath, 'utf8');

const createBatchStart = content.indexOf('const createBatch = async');
if (createBatchStart !== -1) {
  const createBatchEnd = content.indexOf('};', createBatchStart) + 2;
  const originalCreateBatch = content.substring(createBatchStart, createBatchEnd);
  
  const replacement = `const createReceiving = async (event) => {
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
      alert("Tạo phiếu tiếp nhận thành công. Vui lòng chuyển sang module Kho để nhập chi tiết đàn (sẽ được mở rộng trong phiên bản tiếp theo).");
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };`;
  
  content = content.replace(originalCreateBatch, replacement);
  fs.writeFileSync(jsxPath, content, 'utf8');
  console.log('Fixed createReceiving function');
} else {
  console.log('createBatch not found');
}

