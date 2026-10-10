const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/PurchaseProposalCreate.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Fix AutocompleteField for Linh kiện
content = content.replace(
  'value={item.partName ? ${item.partCode} -  : ""}',
  'value={item.partName ? (item.partCode ? ${item.partCode} -  : item.partName) : ""}'
);

// 2. Wrap Condition with item.itemType === "instrument"
const conditionSectionRegex = /(<div className="sbm-form-group" style={{ gridColumn: "span 3" }}>\\s*<label[^>]*>\\s*Tình trạng đàn \\*\\s*<\\/label>[\\s\\S]*?<\\/div>\\s*)<div className="sbm-form-group" style={{ gridColumn: "span 3" }}>\\s*<label[^>]*>\\s*Giá nhập \\(VNĐ\\) \\*/;

content = content.replace(conditionSectionRegex, (match, conditionDiv) => {
  return {item.itemType === "instrument" && (\\n                          \                        )}\\n                        <div className="sbm-form-group" style={{ gridColumn: item.itemType === "sparePart" ? "span 5" : "span 3" }}>\\n                          <label\\n                            style={{\\n                              fontSize: "12px",\\n                              fontWeight: "600",\\n                              color: "#475569",\\n                              marginBottom: "6px",\\n                              display: "block",\\n                            }}\\n                          >\\n                            Giá nhập (VNĐ) *;
});

const noteSectionRegex = /<div className="sbm-form-group" style={{ gridColumn: "span 4" }}>\\s*<label[^>]*>\\s*Ghi chú\\s*<\\/label>/;
content = content.replace(noteSectionRegex, <div className="sbm-form-group" style={{ gridColumn: item.itemType === "sparePart" ? "span 5" : "span 4" }}>\\n                          <label\\n                            style={{\\n                              fontSize: "12px",\\n                              fontWeight: "600",\\n                              color: "#475569",\\n                              marginBottom: "6px",\\n                              display: "block",\\n                            }}\\n                          >\\n                            Ghi chú\\n                          </label>);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Patched Successfully');
