const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/InstrumentManagement.css');
let css = fs.readFileSync(cssPath, 'utf8');

const target = `.im-id-badge {
  background: #f1f5f9;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 700;
  color: #334155;
  font-family: 'Courier New', Courier, monospace;
  font-size: 11px;
}`;

// I will just use regex to insert the new rules
css = css.replace('.im-id-badge {', '.im-id-badge { display: inline-block; text-align: center; word-break: break-word; white-space: normal;');

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Fixed im-id-badge CSS');

