const fs = require('fs');
const file = 'src/App.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    '<Route path="/supplier-batch-management/create" element={<PurchaseOrderCreate />} />\n',
    ''
);

fs.writeFileSync(file, content);
console.log("Removed route from App.jsx");
