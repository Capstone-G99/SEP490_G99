const fs = require('fs');
const path = require('path');

const files = [
    'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.css',
    'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/InstrumentManagement.css',
    'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/WarehouseLocation.css',
    'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/PersonnelManagement.css'
];

for (const file of files) {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        
        // Remove the appended rules that enforce a single row with horizontal scroll
        content = content.replace(/\.[a-zA-Z0-9_-]+-kpi-grid\s*\{\s*display:\s*flex\s*!important;\s*flex-wrap:\s*nowrap\s*!important;\s*overflow-x:\s*auto\s*!important;\s*padding-bottom:\s*8px\s*!important;\s*\}/g, '');
        content = content.replace(/\.[a-zA-Z0-9_-]+-kpi-card\s*\{\s*flex:\s*0\s*0\s*250px\s*!important;\s*\}/g, '');
        content = content.replace(/\.[a-zA-Z0-9_-]+-kpi-grid::-webkit-scrollbar\s*\{\s*display:\s*none;\s*\}/g, '');
        content = content.replace(/\.[a-zA-Z0-9_-]+-kpi-grid\s*\{\s*-ms-overflow-style:\s*none;\s*scrollbar-width:\s*none;\s*\}/g, '');
        
        // Let's also handle the multiline format used in SupplierBatchManagement.css
        content = content.replace(/\.sbm-kpi-grid\s*\{\s*display:\s*flex\s*!important;\s*flex-wrap:\s*nowrap\s*!important;\s*overflow-x:\s*auto\s*!important;\s*padding-bottom:\s*8px\s*!important;\s*\}/g, '');
        content = content.replace(/\.sbm-kpi-card\s*\{\s*flex:\s*0\s*0\s*250px\s*!important;\s*\}/g, '');
        
        fs.writeFileSync(file, content, 'utf8');
        console.log(`Cleaned ${file}`);
    } else {
        console.log(`File not found: ${file}`);
    }
}

