const fs = require('fs');

const filePath = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/MasterData.jsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Center the classification code column header
content = content.replace(/<th>(MÃ PHÂN LOẠI|MÃ HÃNG)<\/th>/g, '<th className="text-center">$1</th>');

// 2. Center the badge TD in Types and Brands tab
// In Types tab: <td><span className="im-id-badge">{type.typeCode || type.instrumentTypeId}</span></td>
// In Brands tab: <td><span className="im-id-badge">{brand.brandCode || brand.brandId}</span></td>
content = content.replace(/<td><span className="im-id-badge">/g, '<td className="text-center"><span className="im-id-badge">');

fs.writeFileSync(filePath, content, 'utf8');
console.log("MasterData.jsx updated successfully.");

