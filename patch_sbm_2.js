const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add warehouseService import
content = content.replace(
  /import { brandService, instrumentTypeService, instrumentModelService } from "\.\.\/\.\.\/api\/masterDataService";/,
  'import { brandService, instrumentTypeService, instrumentModelService, warehouseService } from "../../api/masterDataService";'
);

// 2. Add warehouses state
content = content.replace(
  /const \[models, setModels\] = useState\(\[\]\);/,
  'const [models, setModels] = useState([]);\n  const [warehouses, setWarehouses] = useState([]);'
);

// 3. Update loadData
content = content.replace(
  /const \[nextSuppliers, nextBatches, nextTypes, nextBrands, nextModels\] = await Promise\.all\(\[supplierService\.getAll\(\), batchService\.getAll\(\), instrumentTypeService\.getAll\(\), brandService\.getAll\(\), instrumentModelService\.getAll\(\)\]\);/,
  'const [nextSuppliers, nextBatches, nextTypes, nextBrands, nextModels, nextWarehouses] = await Promise.all([supplierService.getAll(), batchService.getAll(), instrumentTypeService.getAll(), brandService.getAll(), instrumentModelService.getAll(), warehouseService.getAll()]);'
);

content = content.replace(
  /setModels\(nextModels\);/,
  'setModels(nextModels);\n        setWarehouses(nextWarehouses);'
);

// 4. Update Kho đích select
content = content.replace(
  /<select className="sbm-input" required value=\{poForm\.warehouseId\} onChange=\{\(e\) => setPoForm\(\{ \.\.\.poForm, warehouseId: e\.target\.value \}\)\}>\s*<option value="1">Kho Chính \(Q7\)<\/option>\s*<option value="2">Kho Trưng Bày<\/option>\s*<\/select>/,
  `<select className="sbm-input" required value={poForm.warehouseId} onChange={(e) => setPoForm({ ...poForm, warehouseId: e.target.value })}>
                      <option value="">Chọn kho đích</option>
                      {warehouses.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
                    </select>`
);

// 5. Update Table headers and add No / Maker
const oldThead = `                      <tr>
                        <th>Model</th>
                        <th>Tình trạng</th>
                        <th>Số lượng</th>
                        <th>Năm SX</th>
                        <th>Quốc gia</th>
                        <th>Giá nhập (Dự kiến)</th>
                        <th>Serial (Tùy chọn)</th>
                        <th></th>
                      </tr>`;

const newThead = `                      <tr>
                        <th style={{ width: "30px" }}>No</th>
                        <th>Maker (Brand)</th>
                        <th>Model</th>
                        <th>Tình trạng</th>
                        <th>Số lượng</th>
                        <th>Năm SX</th>
                        <th>Quốc gia</th>
                        <th>Giá nhập (Dự kiến)</th>
                        <th>Serial (Tùy chọn)</th>
                        <th></th>
                      </tr>`;

content = content.replace(oldThead, newThead);

// 6. Update Table body rows
const oldTr = `                        <tr key={idx}>
                          <td>
                            <select className="sbm-input" required value={item.modelId}`;

const newTr = `                        <tr key={idx}>
                          <td style={{ textAlign: "center", color: "#64748b" }}>{idx + 1}</td>
                          <td className="sbm-text-bold" style={{ color: "#8f55d9" }}>
                            {models.find(m => m.modelId === Number(item.modelId))?.brand?.brandName || brands.find(b => b.brandId === models.find(m => m.modelId === Number(item.modelId))?.brandId)?.brandName || '-'}
                          </td>
                          <td>
                            <select className="sbm-input" required value={item.modelId}`;

content = content.replace(new RegExp(oldTr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), newTr);

// 7. Add Total Quantity row
const oldTbodyEnd = `                      ))}
                    </tbody>`;

const newTbodyEnd = `                      ))}
                      <tr>
                        <td colSpan="4" style={{ textAlign: "right", fontWeight: "bold", padding: "12px 8px" }}>Total Quantity:</td>
                        <td style={{ fontWeight: "bold", padding: "12px 8px", color: "#10b981" }}>{poForm.batchItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)}</td>
                        <td colSpan="5"></td>
                      </tr>
                    </tbody>`;

content = content.replace(oldTbodyEnd, newTbodyEnd);

fs.writeFileSync(filePath, content, 'utf8');
console.log("File patched successfully!");

