const fs = require('fs');

const cssPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.css';
let cssContent = fs.readFileSync(cssPath, 'utf8');

if (!cssContent.includes('.im-search-row')) {
    cssContent += `\n\n.im-search-row {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  flex-wrap: wrap;\n}\n`;
    fs.writeFileSync(cssPath, cssContent, 'utf8');
    console.log('Updated MasterData.css');
}

const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

// Add handleDelete function before saveMasterData
if (!jsxContent.includes('const handleDelete = async () => {')) {
    const handleDeleteCode = `
  const handleDelete = async () => {
    if (!editingItem) return;
    if (!window.confirm(\`Bạn có chắc chắn muốn chuyển \${modalType === 'type' ? 'phân loại' : modalType === 'brand' ? 'thương hiệu' : 'dòng model'} này sang trạng thái NGỪNG HOẠT ĐỘNG?\`)) return;
    
    setIsSaving(true);
    setError("");
    try {
      if (modalType === "type") {
        await instrumentTypeService.remove(editingItem.instrumentTypeId);
      } else if (modalType === "brand") {
        await brandService.remove(editingItem.brandId);
      } else {
        await instrumentModelService.remove(editingItem.modelId);
      }
      
      await loadData();
      setIsSaving(false);
      closeModal();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể chuyển trạng thái dữ liệu."));
      setIsSaving(false);
    }
  };
`;
    jsxContent = jsxContent.replace('const saveMasterData = async () => {', handleDeleteCode + '\n  const saveMasterData = async () => {');
}

// Add Trash icon to imports if not there
if (!jsxContent.includes('Trash2')) {
    jsxContent = jsxContent.replace('Save, Check', 'Save, Check, Trash2');
}

// Add delete button in modal footer
const originalFooter = `<div className="im-modal-footer">
              <button onClick={closeModal} className="im-btn im-btn-outline">
                Hủy bỏ
              </button>
              <button 
                onClick={saveMasterData} 
                disabled={isSaving || isSaved}
                className="im-btn im-btn-primary"
              >
                {isSaving ? (
                  <><RefreshCw size={16} className="animate-spin" /> Đang thẩm định...</>
                ) : isSaved ? (
                  <><Check size={16} /> Đã Lưu Chuẩn Hóa!</>
                ) : (
                  <><Save size={16} /> Lưu Dữ Liệu Master</>
                )}
              </button>
            </div>`;

const newFooter = `<div className="im-modal-footer" style={{ display: 'flex', justifyContent: editingItem ? 'space-between' : 'flex-end', width: '100%' }}>
              {editingItem && (
                <button onClick={handleDelete} disabled={isSaving} className="im-btn" style={{ background: '#fee2e2', color: '#ef4444', border: 'none' }}>
                  <Trash2 size={16} /> Xóa / Ngừng hoạt động
                </button>
              )}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={closeModal} className="im-btn im-btn-outline">
                  Hủy bỏ
                </button>
                <button 
                  onClick={saveMasterData} 
                  disabled={isSaving || isSaved}
                  className="im-btn im-btn-primary"
                >
                  {isSaving ? (
                    <><RefreshCw size={16} className="animate-spin" /> Đang thẩm định...</>
                  ) : isSaved ? (
                    <><Check size={16} /> Đã Lưu Chuẩn Hóa!</>
                  ) : (
                    <><Save size={16} /> Lưu Dữ Liệu Master</>
                  )}
                </button>
              </div>
            </div>`;

jsxContent = jsxContent.replace(originalFooter, newFooter);
// Try replacing with \r\n if \n doesn't match
if (jsxContent.includes(originalFooter) === false) {
    const originalFooterRN = originalFooter.replace(/\n/g, '\r\n');
    jsxContent = jsxContent.replace(originalFooterRN, newFooter);
}

// Wait, the spacing might be different. Let's just use regex for the modal footer.
const footerRegex = /<div className="im-modal-footer">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*\)/;
if (footerRegex.test(jsxContent) && !jsxContent.includes('Xóa / Ngừng hoạt động')) {
  jsxContent = jsxContent.replace(/<div className="im-modal-footer">[\s\S]*?<\/button>\s*<\/div>/, newFooter);
}

fs.writeFileSync(jsxPath, jsxContent, 'utf8');
console.log('Updated MasterData.jsx');
