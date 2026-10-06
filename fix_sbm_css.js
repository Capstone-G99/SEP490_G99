const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.css');
let css = fs.readFileSync(cssPath, 'utf8');

css = css.replace('overflow-x: auto;', 'overflow-x: hidden;');

// also fix "Các cột không thẳng hàng so với tên cột" -> The columns are not aligned with column names.
// This might be because the header and body have different layouts if there's display block.
// Wait, is there any display: block for table? Let's remove them if any.
css = css.replace(/display:\s*block\s*!important;/g, '');

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Fixed CSS');

