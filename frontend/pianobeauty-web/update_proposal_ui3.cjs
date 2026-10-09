const fs = require('fs');
const file = 'src/pages/admin/PurchaseProposalCreate.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    /recommendedQuantity: "1",\s*note: "",/,
    'recommendedQuantity: "1",\n  purchasePrice: "",\n  note: "",'
);

content = content.replace(
    /recommendedQuantity: Number\(item\.recommendedQuantity\),\s*note: item\.note \? item\.note\.trim\(\) : null,/,
    'recommendedQuantity: Number(item.recommendedQuantity),\n          purchasePrice: Number(item.purchasePrice || 0),\n          note: item.note ? item.note.trim() : null,'
);

fs.writeFileSync(file, content);
console.log("Updated UI 3");
