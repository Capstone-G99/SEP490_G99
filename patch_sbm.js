const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update imports
content = content.replace(
  /import { brandService, instrumentTypeService } from "\.\.\/\.\.\/api\/masterDataService";/,
  'import { brandService, instrumentTypeService, instrumentModelService } from "../../api/masterDataService";'
);

// 2. Add models state
content = content.replace(
  /const \[brands, setBrands\] = useState\(\[\]\);/,
  'const [brands, setBrands] = useState([]);\n  const [models, setModels] = useState([]);'
);

// 3. Update loadData to fetch models
content = content.replace(
  /const \[nextSuppliers, nextBatches, nextTypes, nextBrands\] = await Promise\.all\(\[supplierService\.getAll\(\), batchService\.getAll\(\), instrumentTypeService\.getAll\(\), brandService\.getAll\(\)\]\);/,
  'const [nextSuppliers, nextBatches, nextTypes, nextBrands, nextModels] = await Promise.all([supplierService.getAll(), batchService.getAll(), instrumentTypeService.getAll(), brandService.getAll(), instrumentModelService.getAll()]);'
);

content = content.replace(
  /setBrands\(nextBrands\);/,
  'setBrands(nextBrands);\n      setModels(nextModels);'
);

// 4. Update receivingForm state
content = content.replace(
  /const \[receivingForm, setReceivingForm\] = useState\(\{ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "" \}\);/,
  'const [receivingForm, setReceivingForm] = useState({ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "", instruments: [] });'
);

// 5. Update createReceiving reset state
content = content.replace(
  /setReceivingForm\(\{ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "" \}\);/,
  'setReceivingForm({ supplierId: "", warehouseId: 1, batchCode: "", invoiceDate: "", shipmentDate: "", portOfLoading: "", portOfDischarge: "", containerInfo: "", paymentTerms: "", notes: "", instruments: [] });'
);

// 6. Update createReceiving logic to save instruments
content = content.replace(
  /await receivingService\.create\(\{\s*supplierId: Number\(receivingForm\.supplierId\) \|\| null,\s*warehouseId: Number\(receivingForm\.warehouseId\),\s*batchId: batch\.batchId,\s*notes: "Tiếp nhận lô hàng " \+ receivingForm\.batchCode,\s*\}\);/,
  `await receivingService.create({
        supplierId: Number(receivingForm.supplierId) || null,
        warehouseId: Number(receivingForm.warehouseId),
        batchId: batch.batchId,
        notes: "Tiếp nhận lô hàng " + receivingForm.batchCode,
      });

      const newInstruments = receivingForm.instruments || [];
      if (newInstruments.length > 0) {
        await Promise.all(newInstruments.map(async (inst, index) => {
          if (!inst.modelId) return;
          const model = models.find(m => m.modelId === Number(inst.modelId));
          const inventoryNumber = inst.inventoryNumber || \`\${batch.batchCode}-\${(index + 1).toString().padStart(3, '0')}\`;
          
          await instrumentService.create({
            inventoryNumber,
            batchId: batch.batchId,
            instrumentTypeId: model ? model.instrumentTypeId : 1,
            modelId: Number(inst.modelId),
            serialNumber: inst.serialNumber || null,
            condition: inst.condition || "New",
            warehouseId: Number(receivingForm.warehouseId),
            notes: "Nhập từ lô " + batch.batchCode
          });
        }));
      }`
);

content = content.replace(
  /alert\("Tạo lô hàng và phiếu tiếp nhận thành công\. Vui lòng chuyển sang module Kho để nhập chi tiết đàn\."\);/,
  'alert("Tạo lô hàng, phiếu tiếp nhận và sản phẩm thành công!");'
);

// 7. Add instruments section to the form
const section3EndRegex = /<\/div>\s*<\/div>\s*<div className="sbm-modal-footer">/;

const section4Html = `</div>
              </div>

              <div className="sbm-form-section" style={{ paddingTop: "16px", borderTop: "1px solid #e2e8f0", marginTop: "16px" }}>
                <h3 style={{ fontSize: "16px", marginBottom: "16px", color: "#334155", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>4. Danh sách Nhạc cụ (Tùy chọn)</span>
                  <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setReceivingForm({...receivingForm, instruments: [...(receivingForm.instruments || []), { modelId: "", serialNumber: "", condition: "New", inventoryNumber: "" }]})} style={{ padding: "4px 8px", fontSize: "12px", gap: "4px" }}>
                    <PlusCircle size={14} /> Thêm dòng
                  </button>
                </h3>
                {(receivingForm.instruments || []).length > 0 && (
                  <div className="sbm-table-wrapper" style={{ marginBottom: "16px", maxHeight: "300px", overflowY: "auto" }}>
                    <table className="sbm-table">
                      <thead>
                        <tr>
                          <th>Model (Bắt buộc)</th>
                          <th>Serial Number</th>
                          <th>Tình trạng</th>
                          <th>Mã Kiểm Kê (Tùy chọn)</th>
                          <th style={{ textAlign: "right", width: "40px" }}>Xóa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {receivingForm.instruments.map((inst, idx) => (
                          <tr key={idx}>
                            <td>
                              <select className="sbm-input" required value={inst.modelId} onChange={(e) => {
                                const newInsts = [...receivingForm.instruments];
                                newInsts[idx].modelId = e.target.value;
                                setReceivingForm({ ...receivingForm, instruments: newInsts });
                              }} style={{ padding: "4px", fontSize: "13px", height: "30px" }}>
                                <option value="">Chọn Model...</option>
                                {models.map(m => <option key={m.modelId} value={m.modelId}>{m.modelName}</option>)}
                              </select>
                            </td>
                            <td>
                              <input className="sbm-input" placeholder="Serial" value={inst.serialNumber} onChange={(e) => {
                                const newInsts = [...receivingForm.instruments];
                                newInsts[idx].serialNumber = e.target.value;
                                setReceivingForm({ ...receivingForm, instruments: newInsts });
                              }} style={{ padding: "4px", fontSize: "13px", height: "30px" }} />
                            </td>
                            <td>
                              <select className="sbm-input" value={inst.condition} onChange={(e) => {
                                const newInsts = [...receivingForm.instruments];
                                newInsts[idx].condition = e.target.value;
                                setReceivingForm({ ...receivingForm, instruments: newInsts });
                              }} style={{ padding: "4px", fontSize: "13px", height: "30px" }}>
                                <option value="New">Mới 100%</option>
                                <option value="Used">Đã qua sử dụng</option>
                                <option value="Refurbished">Tân trang</option>
                              </select>
                            </td>
                            <td>
                              <input className="sbm-input" placeholder="Tự tạo nếu trống" value={inst.inventoryNumber} onChange={(e) => {
                                const newInsts = [...receivingForm.instruments];
                                newInsts[idx].inventoryNumber = e.target.value;
                                setReceivingForm({ ...receivingForm, instruments: newInsts });
                              }} style={{ padding: "4px", fontSize: "13px", height: "30px" }} />
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button type="button" onClick={() => {
                                const newInsts = receivingForm.instruments.filter((_, i) => i !== idx);
                                setReceivingForm({ ...receivingForm, instruments: newInsts });
                              }} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", padding: "4px" }}>
                                <X size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="sbm-modal-footer">`;

content = content.replace(section3EndRegex, section4Html);

// Make modal slightly wider to fit the table nicely
content = content.replace(/style=\{\{ maxWidth: "580px" \}\}/, 'style={{ maxWidth: "800px" }}');

fs.writeFileSync(filePath, content, 'utf8');
console.log("File patched successfully!");

