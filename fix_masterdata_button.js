const fs = require('fs');

const filePath = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/MasterData.jsx';
let content = fs.readFileSync(filePath, 'utf8');

content = content.replace(
  /<button onClick=\{\(\) => openModalWith\('type'\)\} className="im-btn im-btn-primary">\s*<Plus size=\{16\} \/>\s*[\s\S]*?<\/button>/,
  ''
);

fs.writeFileSync(filePath, content, 'utf8');
console.log("MasterData.jsx updated successfully.");

