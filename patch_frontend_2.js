const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const discrepancyModalContent = `      {/* Discrepancy Modal */}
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
    </div>
  );
}
`;

content = content.replace(
  /\{\/\* Discrepancy Modal \*\/\}\s*\{isDiscrepancyModalOpen && \([\s\S]*$/,
  discrepancyModalContent
);

fs.writeFileSync(filePath, content);

