
const fs = require('fs');
let lines = fs.readFileSync('frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx', 'utf8').split('\n');
lines[152] = '                  <span className=\"sbm-kpi-label\">Ð?i Tác Xu?t Xu?ng</span>';
lines[162] = '                  <span className=\"sbm-kpi-label\">Lô Ðã Ghi Danh Vào H? Th?ng</span>';
lines[309] = '                    <span>Chi Ti?t Lô Hàng & Vòng Ð?i Nh?c C?</span>';
lines[354] = '                  <span>Xu?t Excel Cây Ðàn Này</span>';
fs.writeFileSync('frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx', lines.join('\n'));

