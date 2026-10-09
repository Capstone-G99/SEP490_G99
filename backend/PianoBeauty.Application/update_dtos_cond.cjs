const fs = require('fs');
const file = 'Features/PurchaseProposals/DTOs/PurchaseProposalDtos.cs';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'public string InstrumentName { get; set; } = null!;',
    'public string InstrumentName { get; set; } = null!;\n    public string Condition { get; set; } = null!;'
);

content = content.replace(
    'public string InstrumentName { get; set; } = null!;',
    'public string InstrumentName { get; set; } = null!;\n    public string Condition { get; set; } = null!;'
);

content = content.replace(
    'InstrumentName = proposalItem.InstrumentName,',
    'InstrumentName = proposalItem.InstrumentName,\n                Condition = proposalItem.Condition,'
);

fs.writeFileSync(file, content);
console.log("Updated DTOs");
