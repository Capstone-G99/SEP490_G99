const fs = require('fs');
const filePath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\Dashboard.jsx';

let content = fs.readFileSync(filePath, 'utf8');

content = content.replace(
  'Xem quản lý kho <ArrowUpRight',
  'Xem quản lý đàn <ArrowUpRight'
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed text');

