const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'frontend/pianobeauty-web/src/components/sidebar/Sidebar.css');
let css = fs.readFileSync(cssPath, 'utf8');

css = css.replace('.sidebar-navigation {', '.sidebar-navigation { padding-bottom: 30px;');
css = css.replace('bottom: -22px;', 'bottom: 0;');

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Fixed Sidebar CSS');

