const fs = require('fs');
let code = fs.readFileSync('backend/PianoBeauty.Application/Features/Instruments/Queries/GetAllInstrumentsQuery.cs', 'utf8');
const searchStr = 'if (request.BrandId.HasValue)\r\n        {\r\n            instruments = instruments.Where(i => i.Model.BrandId == request.BrandId.Value).ToList();\r\n        }';
const repStr = searchStr + '\r\n\r\n        if (request.ModelId.HasValue)\r\n        {\r\n            instruments = instruments.Where(i => i.ModelId == request.ModelId.Value).ToList();\r\n        }';
code = code.replace(searchStr, repStr);
fs.writeFileSync('backend/PianoBeauty.Application/Features/Instruments/Queries/GetAllInstrumentsQuery.cs', code, 'utf8');
console.log('Done');
