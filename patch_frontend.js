const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add discrepancyBatchId state
content = content.replace(
  'const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);',
  'const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);\n  const [discrepancyBatchId, setDiscrepancyBatchId] = useState(null);'
);

// 2. Set discrepancyBatchId when opening modal
content = content.replace(
  /onClick=\{\(e\) => \{ e\.stopPropagation\(\); setIsDiscrepancyModalOpen\(true\); \}\}/g,
  'onClick={(e) => { e.stopPropagation(); setDiscrepancyBatchId(batch.batchId); setIsDiscrepancyModalOpen(true); }}'
);

// 3. Update Warehouse dropdown in Receiving Modal
content = content.replace(
  /<option value="1">Kho Ch.*<\/option>\s*<option value="2">Kho Tr.*<\/option>/,
  '<option value="">Chọn kho đích</option>\n                    {warehouses.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}'
);

// 4. Remove right panel
content = content.replace(
  /\s*\{\/\* Right Panel \*\/\}\s*<div className="sbm-panel" style=\{\{ flex: 1 \}\}>[\s\S]*?(?=<\/div>\s*<\/div>\s*<\/main>)/,
  ''
);

// Fix left panel flex
content = content.replace(
  /<div className="sbm-panel" style=\{\{ flex: 1\.5 \}\}>/,
  '<div className="sbm-panel" style={{ flex: 1 }}>'
);


// 5. Build the Item List table snippet to reuse
const itemListTableSnippet = `
              <div style={{ marginTop: "20px", maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                <table className="sbm-table">
                  <thead style={{ position: "sticky", top: 0, backgroundColor: "#f8fafc" }}>
                    <tr>
                      <th>STT</th>
                      <th>Maker (Brand)</th>
                      <th>Model</th>
                      <th>Tình trạng</th>
                      <th>Số lượng</th>
                      <th>Serial</th>
                      <th>Giá dự kiến</th>
                    </tr>
                  </thead>
                  <tbody>
                    {po?.batchItems?.map((item, index) => {
                      const model = models.find(m => m.modelId === item.modelId);
                      const brand = brands.find(b => b.brandId === model?.brandId);
                      return (
                        <tr key={index}>
                          <td className="sbm-text-muted">{index + 1}</td>
                          <td className="sbm-text-bold" style={{ color: '#8f55d9' }}>{model?.brand?.brandName || brand?.brandName || '-'}</td>
                          <td className="sbm-text-bold" style={{ color: '#9333ea' }}>{model?.modelName || '-'}</td>
                          <td><span className="sbm-badge sbm-badge-gray">{item.condition || '-'}</span></td>
                          <td>{item.quantity || 1}</td>
                          <td><span className="sbm-badge sbm-badge-gray">{item.serialNumber || '-'}</span></td>
                          <td>{item.proposedPurchasePrice ? item.proposedPurchasePrice.toLocaleString() : '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
`;

// 6. Insert Item List into Receiving Modal
content = content.replace(
  /<div style=\{\{ backgroundColor: "#f8fafc"([^>]+)>\s*<h4[^>]+>Th.*ng tin.*<\/h4>[\s\S]*?<\/div>\s*\);\s*\}\)\(\)\}/,
  `$&
              {(() => {
                const po = batchDetails[receivingBatchId];
                if (!po || !po.batchItems || po.batchItems.length === 0) return null;
                return (${itemListTableSnippet});
              })()}`
);


// 7. Replace Discrepancy Modal content
const discrepancyModalContent = `
      {/* Discrepancy Modal */}
      {isDiscrepancyModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "800px" }}>
            <div className="sbm-modal-header-dark" style={{ background: '#dc2626' }}>
              <h2 className="sbm-modal-title-light">Báo Cáo Sai Lệch</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsDiscrepancyModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={reportDiscrepancy}>
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po) return null;
                const supplierName = suppliers.find(s => s.supplierId === po.supplierId)?.supplierName || '-';
                const warehouseName = warehouses.find(w => w.warehouseId === po.warehouseId)?.warehouseName || '-';
                return (
                  <div style={{ backgroundColor: "#fef2f2", padding: "16px", borderRadius: "8px", border: "1px solid #fecaca", marginBottom: "20px" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#991b1b", fontSize: "14px", fontWeight: "600" }}>Thông tin Đơn đặt hàng</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                      <div><span style={{ color: "#b91c1c" }}>Mã PO:</span> <strong style={{ color: "#7f1d1d" }}>{po.batchCode}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Nhà cung cấp:</span> <strong style={{ color: "#7f1d1d" }}>{supplierName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Kho đích:</span> <strong style={{ color: "#7f1d1d" }}>{warehouseName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Tổng SL:</span> <strong style={{ color: "#7f1d1d" }}>{po.totalQuantity || po.instrumentCount || 0}</strong></div>
                    </div>
                  </div>
                );
              })()}
              
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po || !po.batchItems || po.batchItems.length === 0) return null;
                return (
                  <div style={{ marginBottom: "20px", maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    <table className="sbm-table">
                      <thead style={{ position: "sticky", top: 0, backgroundColor: "#f8fafc" }}>
                        <tr>
                          <th>STT</th>
                          <th>Model</th>
                          <th>Số lượng (PO)</th>
                          <th>Số lượng (Thực tế)</th>
                          <th>Lý do sai lệch chi tiết</th>
                        </tr>
                      </thead>
                      <tbody>
                        {po.batchItems.map((item, index) => {
                          const model = models.find(m => m.modelId === item.modelId);
                          return (
                            <tr key={index}>
                              <td className="sbm-text-muted">{index + 1}</td>
                              <td className="sbm-text-bold">{model?.modelName || '-'}</td>
                              <td>{item.quantity || 1}</td>
                              <td><input type="number" className="sbm-input" placeholder="SL Thực" style={{ padding: "4px", width: "80px" }} /></td>
                              <td><input type="text" className="sbm-input" placeholder="Lý do..." style={{ padding: "4px", width: "100%" }} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div className="sbm-form-group">
                <label>Ghi chú chung / Mô tả</label>
                <textarea className="sbm-input" rows="3" required value={discrepancyNotes} onChange={(e) => setDiscrepancyNotes(e.target.value)}></textarea>
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsDiscrepancyModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" style={{ background: '#dc2626', borderColor: '#dc2626' }}>Gửi Báo Cáo</button>
              </div>
            </form>
          </div>
        </div>
      )}
`;

content = content.replace(
  /\{\/\* Discrepancy Modal \*\/\}\s*\{isDiscrepancyModalOpen && \([\s\S]*?\}\)/,
  discrepancyModalContent
);


fs.writeFileSync(filePath, content);
console.log('Patched SupplierBatchManagement.jsx successfully');

