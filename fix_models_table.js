const fs = require('fs');
const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

// 1. Replace Table Headers
const oldHeaders = /<th>KÍCH THƯỚC CHUẨN<\/th>\s*<th>MÀU SẮC<\/th>/g;
const newHeaders = '<th className="text-center">TRẠNG THÁI</th>';

if (jsxContent.match(oldHeaders)) {
  jsxContent = jsxContent.replace(oldHeaders, newHeaders);
} else {
  // Try fallback without unicode 
  const oldHeadersFallback = /<th>KÃ CH THÆ¯á»šC CHUáº¨N<\/th>[\s\S]*?<th>MÃ€U Sáº®C<\/th>/g;
  jsxContent = jsxContent.replace(oldHeadersFallback, newHeaders);
}


// 2. Replace Table Cells
const oldCells = /<td className="im-font-mono">—<\/td>\s*<td>—<\/td>/g;
const newCells = '<td className="text-center"><span className={`im-status ${model.isActive ? \'im-status-ready\' : \'im-status-inactive\'}`}>{model.isActive ? \'Kích hoạt\' : \'Tạm ngưng\'}</span></td>';

if (jsxContent.match(oldCells)) {
  jsxContent = jsxContent.replace(oldCells, newCells);
} else {
  // Try fallback
  const oldCellsFallback = /<td className="im-font-mono">â€”<\/td>[\s\S]*?<td>â€”<\/td>/g;
  jsxContent = jsxContent.replace(oldCellsFallback, newCells);
}

fs.writeFileSync(jsxPath, jsxContent, 'utf8');
console.log('Fixed models table');

