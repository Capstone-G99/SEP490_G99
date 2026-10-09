const fs = require('fs');
const file = 'Features/PurchaseProposals/DTOs/PurchaseProposalDtos.cs';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'public string InstrumentName { get; set; } = null!;\r\n    public string Condition { get; set; } = null!;\r\n    public string Condition { get; set; } = null!;',
    'public string InstrumentName { get; set; } = null!;\r\n    public string Condition { get; set; } = null!;'
);
content = content.replace(
    'public string InstrumentName { get; set; } = null!;\n    public string Condition { get; set; } = null!;\n    public string Condition { get; set; } = null!;',
    'public string InstrumentName { get; set; } = null!;\n    public string Condition { get; set; } = null!;'
);

content = content.replace(
    '    public string InstrumentName { get; set; } = null!;\r\n    public int RecommendedQuantity { get; set; }',
    '    public string InstrumentName { get; set; } = null!;\r\n    public string Condition { get; set; } = null!;\r\n    public int RecommendedQuantity { get; set; }'
);
content = content.replace(
    '    public string InstrumentName { get; set; } = null!;\n    public int RecommendedQuantity { get; set; }',
    '    public string InstrumentName { get; set; } = null!;\n    public string Condition { get; set; } = null!;\n    public int RecommendedQuantity { get; set; }'
);


fs.writeFileSync(file, content);
console.log("Fixed DTOs");
