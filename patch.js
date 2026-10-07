const fs = require('fs');
const file = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Remove selectedInstruments
content = content.replace('  const [selectedInstruments, setSelectedInstruments] = useState([]);\n', '');
content = content.replace(/  useEffect\(\(\) => \{\n\s*const detail = batchDetails\[selectedBatchId\];\n\s*if \(\!detail\) \{ setSelectedInstruments\(\[\]\); return; \}\n\s*Promise\.all\(detail\.instruments\.map\(\(item\) => instrumentService\.getById\(item\.instrumentId\)\)\)\n\s*\.then\(setSelectedInstruments\)\n\s*\.catch\(\(cause\) => setError\(apiErrorMessage\(cause\)\)\);\n\s*\}, \[selectedBatchId, batchDetails\]\);\n/, '');

// 2. Replace visibleInstruments
content = content.replace(/  const visibleInstruments = selectedInstruments\.filter\(\(item\) =>\n\s*\(\!typeFilter \|\| item\.instrumentTypeId === Number\(typeFilter\)\) &&\n\s*\(\!brandFilter \|\| item\.model\?\.brand\?\.brandId === Number\(brandFilter\)\) &&\n\s*\(\!statusFilter \|\| item\.status === statusFilter\) &&\n\s*\(\!query \|\| \[item\.inventoryNumber, item\.serialNumber, item\.model\?\.modelName\]\.some\(\(value\) => value\?\.toLowerCase\(\)\.includes\(query\.toLowerCase\(\)\)\)\)\n\s*\);/,
`  const batchItemsList = batchDetails[selectedBatchId]?.batchItems || [];
  const visibleInstruments = batchItemsList.filter((item) => {
    const model = models.find(m => m.modelId === item.modelId);
    return (!typeFilter || item.instrumentTypeId === Number(typeFilter)) &&
    (!brandFilter || model?.brand?.brandId === Number(brandFilter)) &&
    (!statusFilter || item.condition === statusFilter) &&
    (!query || [item.serialNumber, model?.modelName].some((value) => value?.toLowerCase().includes(query.toLowerCase())));
  });`);

// 3. Right panel headers and body
content = content.replace(/<table className="sbm-table">\n\s*<thead>\n\s*<tr>\n\s*<th>STT<\/th>\n\s*<th>Model<\/th>\n\s*<th>Serial<\/th>\n\s*<th>Trạng Thái<\/th>\n\s*<\/tr>\n\s*<\/thead>\n\s*<tbody>\n\s*\{visibleInstruments\.map\(\(item\) => \(\n\s*<tr key=\{item\.instrumentId\}>\n\s*<td className="sbm-text-muted">\{item\.inventoryNumber\}<\/td>\n\s*<td className="sbm-text-bold" style=\{\{ color: '#9333ea' \}\}>\{item\.model\?\.modelName \|\| '-'\}<\/td>\n\s*<td><span className="sbm-badge sbm-badge-gray">\{item\.serialNumber \|\| '-'\}<\/span><\/td>\n\s*<td><span className="sbm-badge sbm-badge-gray">\{item\.status\}<\/span><\/td>\n\s*<\/tr>\n\s*\)\)\}\n\s*<\/tbody>\n\s*<\/table>/,
`<table className="sbm-table">
                  <thead>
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
                    {visibleInstruments.map((item, index) => {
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
                </table>`);

// 4. Update Actions buttons
content = content.replace(/\{isPending && \(\n\s*<button type="button" className="sbm-btn sbm-btn-primary" style=\{\{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px' \}\} onClick=\{\(e\) => \{ e\.stopPropagation\(\); setReceivingBatchId\(batch\.batchId\); setIsReceivingModalOpen\(true\); \}\}>Tạo Phiếu Nhập Kho<\/button>\n\s*\)\}\n\s*\{isReceived && \(\n\s*<button type="button" className="sbm-btn sbm-btn-primary" style=\{\{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px', background: '#dc2626', borderColor: '#dc2626' \}\} onClick=\{\(e\) => \{ e\.stopPropagation\(\); setIsDiscrepancyModalOpen\(true\); \}\}>Báo Cáo Sai Lệch<\/button>\n\s*\)\}/,
`{isPending && (
                            <>
                              <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px' }} onClick={(e) => { e.stopPropagation(); setReceivingBatchId(batch.batchId); setIsReceivingModalOpen(true); }}>Tạo Phiếu Nhập Kho</button>
                              <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px', background: '#dc2626', borderColor: '#dc2626' }} onClick={(e) => { e.stopPropagation(); setIsDiscrepancyModalOpen(true); }}>Báo Cáo Sai Lệch</button>
                            </>
                          )}
                          {!isPending && isReceived && (
                            <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px', background: '#dc2626', borderColor: '#dc2626' }} onClick={(e) => { e.stopPropagation(); setIsDiscrepancyModalOpen(true); }}>Báo Cáo Sai Lệch</button>
                          )}`);

// 5. Update Receiving Modal
content = content.replace(/<form className="sbm-modal-body" onSubmit=\{createReceivingRecord\}>\n\s*<div style=\{\{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" \}\}>/,
`<form className="sbm-modal-body" onSubmit={createReceivingRecord}>
              {/* PO Summary */}
              {(() => {
                const po = batchDetails[receivingBatchId];
                if (!po) return null;
                const supplierName = suppliers.find(s => s.supplierId === po.supplierId)?.supplierName || '-';
                const warehouseName = warehouses.find(w => w.warehouseId === po.warehouseId)?.warehouseName || '-';
                return (
                  <div style={{ backgroundColor: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "20px" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#334155", fontSize: "14px", fontWeight: "600" }}>Thông tin Đơn đặt hàng</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                      <div><span style={{ color: "#64748b" }}>Mã PO:</span> <strong style={{ color: "#0f172a" }}>{po.batchCode}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Nhà cung cấp:</span> <strong style={{ color: "#0f172a" }}>{supplierName}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Kho đích:</span> <strong style={{ color: "#0f172a" }}>{warehouseName}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Tổng SL:</span> <strong style={{ color: "#0f172a" }}>{po.totalQuantity || po.instrumentCount || 0}</strong></div>
                    </div>
                  </div>
                );
              })()}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>`);

fs.writeFileSync(file, content, 'utf8');
console.log('Done!');
