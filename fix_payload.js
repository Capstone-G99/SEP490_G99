const fs = require('fs');
const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

jsxContent = jsxContent.replace(
  'const payload = { typeName: form.name.trim(), description: form.description };\r\n        if (editingItem) await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, typeCode: editingItem.typeCode, isActive: editingItem.isActive });',
  'const payload = { typeName: form.name.trim(), description: form.description, typeCode: form.typeCode };\r\n        if (editingItem) await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, isActive: editingItem.isActive });'
);

jsxContent = jsxContent.replace(
  'const payload = { typeName: form.name.trim(), description: form.description };\n        if (editingItem) await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, typeCode: editingItem.typeCode, isActive: editingItem.isActive });',
  'const payload = { typeName: form.name.trim(), description: form.description, typeCode: form.typeCode };\n        if (editingItem) await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, isActive: editingItem.isActive });'
);

fs.writeFileSync(jsxPath, jsxContent, 'utf8');
console.log('Fixed payload');

