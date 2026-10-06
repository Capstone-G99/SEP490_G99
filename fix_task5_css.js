const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/manager/InventoryTaskAssignment.css');
let content = fs.readFileSync(filePath, 'utf8');

const targetSection = `.stocktake-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 180px 180px;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}`;

const replacement = `.stocktake-toolbar {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) 180px 180px;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}`;

content = content.replace(targetSection, replacement);
fs.writeFileSync(filePath, content, 'utf8');
console.log('Done CSS');

