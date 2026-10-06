const fs = require('fs');
const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

// 1. Add brandCode to state
jsxContent = jsxContent.replace(
  'typeCode: "" });',
  'typeCode: "", brandCode: "" });'
);

// 2. Add brandCode to modal open
jsxContent = jsxContent.replace(
  'typeCode: item?.typeCode || "",',
  'typeCode: item?.typeCode || "",\n        brandCode: item?.brandCode || "",'
);

// 3. Update payload for brand
const oldPayloadStr1 = 'const payload = { brandName: form.name.trim(), description: form.description };\r\n          if (editingItem) await brandService.update(editingItem.brandId, { ...payload, brandCode: editingItem.brandCode, isActive: editingItem.isActive });';
const oldPayloadStr2 = 'const payload = { brandName: form.name.trim(), description: form.description };\n          if (editingItem) await brandService.update(editingItem.brandId, { ...payload, brandCode: editingItem.brandCode, isActive: editingItem.isActive });';

const newPayloadStr = 'const payload = { brandName: form.name.trim(), description: form.description, brandCode: form.brandCode };\n          if (editingItem) await brandService.update(editingItem.brandId, { ...payload, isActive: editingItem.isActive });';

if (jsxContent.includes(oldPayloadStr1)) {
  jsxContent = jsxContent.replace(oldPayloadStr1, newPayloadStr);
} else if (jsxContent.includes(oldPayloadStr2)) {
  jsxContent = jsxContent.replace(oldPayloadStr2, newPayloadStr);
} else {
  // Try regex
  const regex = /const payload = \{ brandName: form\.name\.trim\(\), description: form\.description \};\s*if \(editingItem\) await brandService\.update\(editingItem\.brandId, \{ \.\.\.payload, brandCode: editingItem\.brandCode, isActive: editingItem\.isActive \}\);/;
  jsxContent = jsxContent.replace(regex, newPayloadStr);
}

// 4. Update Modal form rendering
const oldNameField = `<div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>Tên / Mã Dữ Liệu</label>
                  <input type="text" className="im-input" placeholder="Nhập tên..." value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </div>`;

const newNameField = `<div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>{modalType === 'brand' ? 'Tên hãng (BrandName)' : 'Tên / Mã Dữ Liệu'}</label>
                  <input type="text" className="im-input" placeholder="Nhập tên..." value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </div>
                {modalType === 'brand' && (
                  <div className="im-form-group" style={{ marginBottom: '16px' }}>
                    <label>Mã hãng (BrandCode)</label>
                    <input type="text" className="im-input" placeholder="VD: YAM, KAW..." value={form.brandCode || ""} onChange={(event) => setForm({ ...form, brandCode: event.target.value })} />
                  </div>
                )}`;

// We need to match it regardless of \r or \n
const nameFieldRegex = /<div className="im-form-group" style=\{\{ marginBottom: '16px' \}\}>\s*<label>Tên \/ Mã Dữ Liệu<\/label>\s*<input type="text" className="im-input" placeholder="Nhập tên\.\.\." value=\{form\.name\} onChange=\{\(event\) => setForm\(\{ \.\.\.form, name: event\.target\.value \}\)\} \/>\s*<\/div>/;

jsxContent = jsxContent.replace(nameFieldRegex, newNameField);

// Update description label for brand
const oldDescField = `<div className="im-form-group">
                  <label>Mô tả / Ghi chú</label>
                  <textarea className="im-input" rows="3" placeholder="Ghi chú kỹ thuật..." value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}></textarea>
                </div>`;
const newDescField = `<div className="im-form-group">
                  <label>{modalType === 'brand' ? 'Mô tả (Description)' : 'Mô tả / Ghi chú'}</label>
                  <textarea className="im-input" rows="3" placeholder="Ghi chú kỹ thuật..." value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}></textarea>
                </div>`;

const descFieldRegex = /<div className="im-form-group">\s*<label>Mô tả \/ Ghi chú<\/label>\s*<textarea className="im-input" rows="3" placeholder="Ghi chú kỹ thuật\.\.\." value=\{form\.description\} onChange=\{\(event\) => setForm\(\{ \.\.\.form, description: event\.target\.value \}\)\}\><\/textarea>\s*<\/div>/;

jsxContent = jsxContent.replace(descFieldRegex, newDescField);

fs.writeFileSync(jsxPath, jsxContent, 'utf8');
console.log('Fixed brand modal fields');

