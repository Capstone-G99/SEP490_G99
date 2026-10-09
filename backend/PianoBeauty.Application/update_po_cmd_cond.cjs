const fs = require('fs');
const file = 'Features/PurchaseProposals/Commands/CreatePurchaseOrderFromProposalCommand.cs';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'Condition = "New",',
    'Condition = item.Condition,'
);

fs.writeFileSync(file, content);
console.log("Updated PO Command");
