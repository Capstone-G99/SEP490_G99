const fs = require('fs');
const filePath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\Dashboard.jsx';

let content = fs.readFileSync(filePath, 'utf8');

content = content.replace(
  'window.location.href = "/inventory";',
  'navigate("/instrument-management");'
);

// If the user wants the text to say "Quản lý đàn" instead, it's ambiguous. "Liên kết 'Xem quản lý kho' sẽ dẫn đến trang Quản lý đàn". I will change the text to 'Xem quản lý đàn' to be more accurate, but wait, maybe I should just change the link as requested. 

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed link');

