const fs = require('fs');
const file = 'Features/PurchaseProposals/Commands/CreatePurchaseProposalCommand.cs';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'InstrumentName = item.InstrumentName.Trim(),',
    'InstrumentName = item.InstrumentName.Trim(),\n                Condition = item.Condition.Trim(),'
);

content = content.replace(
    '        RuleFor(item => item.InstrumentName)\r\n            .NotEmpty().WithMessage("Tên đàn không được để trống")\r\n            .MaximumLength(200).WithMessage("Tên đàn không được vượt quá 200 ký tự");',
    '        RuleFor(item => item.InstrumentName)\r\n            .NotEmpty().WithMessage("Tên đàn không được để trống")\r\n            .MaximumLength(200).WithMessage("Tên đàn không được vượt quá 200 ký tự");\r\n        RuleFor(item => item.Condition)\r\n            .NotEmpty().WithMessage("Tình trạng không được để trống")\r\n            .Must(c => c == "New" || c == "Used").WithMessage("Tình trạng chỉ được là New hoặc Used");'
);

content = content.replace(
    '        RuleFor(item => item.InstrumentName)\n            .NotEmpty().WithMessage("Tên đàn không được để trống")\n            .MaximumLength(200).WithMessage("Tên đàn không được vượt quá 200 ký tự");',
    '        RuleFor(item => item.InstrumentName)\n            .NotEmpty().WithMessage("Tên đàn không được để trống")\n            .MaximumLength(200).WithMessage("Tên đàn không được vượt quá 200 ký tự");\n        RuleFor(item => item.Condition)\n            .NotEmpty().WithMessage("Tình trạng không được để trống")\n            .Must(c => c == "New" || c == "Used").WithMessage("Tình trạng chỉ được là New hoặc Used");'
);

fs.writeFileSync(file, content);
console.log("Updated Command");
