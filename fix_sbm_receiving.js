const fs = require('fs');
const path = require('path');

const jsxPath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(jsxPath, 'utf8');

// Replace the "Tạo Lô Hàng Mới" button with "Tiếp Nhận Nhạc Cụ"
const btnRegex = /<button[^>]*>\s*<Piano size=\{18\} color="#0f172a" \/>\s*<span>Tiếp Nhận Nhạc Cụ \(Mới\/Cũ\)<\/span>\s*<\/button>\s*<button className="sbm-btn sbm-btn-primary" type="button" onClick=\{[^}]+\}>\s*<PlusCircle size=\{18\} \/>\s*<span>\+ Tạo Lô Hàng Mới<\/span>\s*<\/button>/g;
content = content.replace(btnRegex, `<button className="sbm-btn sbm-btn-primary" type="button" onClick={() => setIsReceivingModalOpen(true)}>
                <Piano size={18} color="#ffffff" />
                <span>Tiếp Nhận Nhạc Cụ (Mới/Cũ)</span>
              </button>`);

// Add isReceivingModalOpen state
content = content.replace('const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);', 
`const [isReceivingModalOpen, setIsReceivingModalOpen] = useState(false);
const [receivingForm, setReceivingForm] = useState({ supplierId: "", warehouseId: 1, notes: "" });`);

// Replace createBatch with createReceiving
const createBatchRegex = /const createBatch = async[\s\S]*?catch \(cause\) \{\s*setError\(apiErrorMessage\(cause\)\);\s*\}\s*setLoading\(false\);\s*\};/g;

content = content.replace(createBatchRegex, `const createReceiving = async (event) => {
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
  };`);
  
// Replace modal JSX
const modalRegex = /\{isBatchModalOpen && \([\s\S]*?Tạo lô hàng mới[\s\S]*?<\/form>\s*<\/div>\s*<\/div>\s*\)\}/g;
content = content.replace(modalRegex, `{isReceivingModalOpen && (
        <div className="sbm-modal-backdrop">
          <div className="sbm-modal-container" style={{ maxWidth: "580px" }}>
            <div className="sbm-modal-header-dark">
              <h2 className="sbm-modal-title-light">Tiếp nhận nhạc cụ</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsReceivingModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={createReceiving}>
              <div className="sbm-form-group">
                <label>Nhà cung cấp</label>
                <select className="sbm-input" required value={receivingForm.supplierId} onChange={(event) => setReceivingForm({ ...receivingForm, supplierId: event.target.value })}>
                  <option value="">Chọn nhà cung cấp</option>
                  {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                </select>
              </div>
              <div className="sbm-form-group">
                <label>Kho hàng</label>
                <select className="sbm-input" required value={receivingForm.warehouseId} onChange={(event) => setReceivingForm({ ...receivingForm, warehouseId: event.target.value })}>
                  <option value="1">Kho Chính (Q7)</option>
                  <option value="2">Kho Trưng Bày</option>
                </select>
              </div>
              <div className="sbm-form-group">
                <label>Ghi chú lô hàng</label>
                <input className="sbm-input" value={receivingForm.notes} onChange={(event) => setReceivingForm({ ...receivingForm, notes: event.target.value })} />
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsReceivingModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}>{loading ? "Đang xử lý..." : "Tạo Phiếu Nhập"}</button>
              </div>
            </form>
          </div>
        </div>
      )}`);

// Need to import receivingService
if (!content.includes('receivingService')) {
  content = content.replace(/import \{ supplierService, batchService \} from "\.\.\/\.\.\/api\/supplyService";/, 'import { supplierService, batchService, receivingService } from "../../api/supplyService";');
}

fs.writeFileSync(jsxPath, content, 'utf8');
console.log('Done replacing receiving form');

