const fs = require('fs');

const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

// 1. Add typeCode to form state
jsxContent = jsxContent.replace(
  'const [form, setForm] = useState({ name: "", description: "", brandId: "", instrumentTypeId: "" });',
  'const [form, setForm] = useState({ name: "", description: "", brandId: "", instrumentTypeId: "", typeCode: "" });'
);

// 2. Set typeCode when opening modal
jsxContent = jsxContent.replace(
  'instrumentTypeId: item?.instrumentTypeId || "",',
  'instrumentTypeId: item?.instrumentTypeId || "",\n      typeCode: item?.typeCode || "",'
);

// 3. Update saveMasterData logic
jsxContent = jsxContent.replace(
  'const payload = { typeName: form.name.trim(), description: form.description };\n        if (editingItem)',
  'const payload = { typeName: form.name.trim(), description: form.description, typeCode: form.typeCode };\n        if (editingItem)'
);

// 4. Update the handleDelete to handle "restore" as well
// First we find the handleDelete block. It should already be there since the last step.
const handleDeleteRegex = /const handleDelete = async \(\) => {[\s\S]*?catch \([^)]+\) {[\s\S]*?}\n  };/;
const newHandleDelete = `const handleToggleActive = async () => {
    if (!editingItem) return;
    const isCurrentlyActive = editingItem.isActive !== false; // handle case where it's undefined (meaning active)
    const actionText = isCurrentlyActive ? 'NGỪNG HOẠT ĐỘNG' : 'KÍCH HOẠT';
    
    if (!window.confirm(\`Bạn có chắc chắn muốn chuyển \${modalType === 'type' ? 'phân loại' : modalType === 'brand' ? 'thương hiệu' : 'dòng model'} này sang trạng thái \${actionText}?\`)) return;
    
    setIsSaving(true);
    setError("");
    try {
      if (modalType === "type") {
        if (isCurrentlyActive) {
          await instrumentTypeService.remove(editingItem.instrumentTypeId);
        } else {
          await instrumentTypeService.update(editingItem.instrumentTypeId, { 
            typeName: editingItem.typeName, 
            description: editingItem.description, 
            typeCode: editingItem.typeCode, 
            isActive: true 
          });
        }
      } else if (modalType === "brand") {
        if (isCurrentlyActive) {
          await brandService.remove(editingItem.brandId);
        } else {
          await brandService.update(editingItem.brandId, {
            brandName: editingItem.brandName,
            description: editingItem.description,
            brandCode: editingItem.brandCode,
            isActive: true
          });
        }
      } else {
        if (isCurrentlyActive) {
          await instrumentModelService.remove(editingItem.modelId);
        } else {
          await instrumentModelService.update(editingItem.modelId, {
            modelName: editingItem.modelName,
            brandId: editingItem.brandId,
            instrumentTypeId: editingItem.instrumentTypeId,
            description: editingItem.description,
            isActive: true
          });
        }
      }
      
      await loadData();
      setIsSaving(false);
      closeModal();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể chuyển trạng thái dữ liệu."));
      setIsSaving(false);
    }
  };`;

if (handleDeleteRegex.test(jsxContent)) {
  jsxContent = jsxContent.replace(handleDeleteRegex, newHandleDelete);
} else {
  // If not found, place it before saveMasterData
  jsxContent = jsxContent.replace('const saveMasterData = async () => {', newHandleDelete + '\n  const saveMasterData = async () => {');
}

// 5. Update footer button to toggle
const footerRegex = /\{editingItem && \([\s\S]*?<Trash2 size=\{16\} \/> XÃ³a \/ Ngá»«ng hoáº¡t Ä‘á»™ng\s*<\/button>\s*\)\}/;
// Note: due to unicode, we might need a looser regex
const footerLooseRegex = /\{editingItem && \(\s*<button onClick=\{handleDelete\}[\s\S]*?<\/button>\s*\)\}/;

const toggleButton = `{editingItem && (
                <button 
                  onClick={handleToggleActive} 
                  disabled={isSaving} 
                  className="im-btn" 
                  style={{ 
                    background: editingItem.isActive !== false ? '#fee2e2' : '#dcfce3', 
                    color: editingItem.isActive !== false ? '#ef4444' : '#16a34a', 
                    border: 'none' 
                  }}
                >
                  <Trash2 size={16} style={{ display: editingItem.isActive !== false ? 'inline' : 'none' }} /> 
                  <Check size={16} style={{ display: editingItem.isActive !== false ? 'none' : 'inline' }} /> 
                  {editingItem.isActive !== false ? ' Xóa / Ngừng hoạt động' : ' Kích hoạt lại'}
                </button>
              )}`;

jsxContent = jsxContent.replace(footerLooseRegex, toggleButton);

// 6. Update the "Thêm Loại Nhạc Cụ" form body to include TypeCode
const typeCodeField = `{modalType === 'type' && (
                <div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>Mã Phân Loại (Tùy chọn)</label>
                  <input type="text" className="im-input" placeholder="VD: U, UX, CF..." value={form.typeCode || ""} onChange={(event) => setForm({ ...form, typeCode: event.target.value })} />
                </div>
              )}`;

const originalNameField = `<div className="im-form-group" style={{ marginBottom: '16px' }}>
                <label>Tên / Mã Dữ Liệu</label>
                <input type="text" className="im-input" placeholder="Nhập tên..." value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </div>`;

jsxContent = jsxContent.replace(originalNameField, originalNameField + '\n              ' + typeCodeField);


// 7. Update status badges to have red color when inactive
// Replace all instances of `type.isActive ? 'im-status-ready' : 'Tạm ngưng'` with `type.isActive ? 'im-status-ready' : 'im-status-inactive'`
// Let's use string replace for the specific lines
jsxContent = jsxContent.replace(/className="im-status im-status-ready"([^>]*?)>\{type.isActive \? 'Hoạt động' : 'Tạm ngưng'\}/g, 'className={`im-status ${type.isActive ? \'im-status-ready\' : \'im-status-inactive\'}`}$1>{type.isActive ? \'Hoạt động\' : \'Tạm ngưng\'}');
jsxContent = jsxContent.replace(/className="im-status im-status-ready"([^>]*?)>\{type.isActive \? 'Hoáº¡t Ä‘á»™ng' : 'Táº¡m ngÆ°ng'\}/g, 'className={`im-status ${type.isActive ? \'im-status-ready\' : \'im-status-inactive\'}`}$1>{type.isActive ? \'Hoạt động\' : \'Tạm ngưng\'}');

jsxContent = jsxContent.replace(/className="im-status im-status-ready"([^>]*?)>\{brand.isActive \? 'Kích hoạt' : 'Tạm ngưng'\}/g, 'className={`im-status ${brand.isActive ? \'im-status-ready\' : \'im-status-inactive\'}`}$1>{brand.isActive ? \'Kích hoạt\' : \'Tạm ngưng\'}');
jsxContent = jsxContent.replace(/className="im-status im-status-ready"([^>]*?)>\{brand.isActive \? 'KÃch hoáº¡t' : 'Táº¡m ngÆ°ng'\}/g, 'className={`im-status ${brand.isActive ? \'im-status-ready\' : \'im-status-inactive\'}`}$1>{brand.isActive ? \'Kích hoạt\' : \'Tạm ngưng\'}');


fs.writeFileSync(jsxPath, jsxContent, 'utf8');
console.log('Updated MasterData.jsx');

