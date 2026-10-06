const fs = require('fs');
const jsxPath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let jsxContent = fs.readFileSync(jsxPath, 'utf8');

const regex = /<div className="im-form-group" style=\{\{ marginBottom: '16px' \}\}>\s*<label>Tên \/ Mã Dữ Liệu<\/label>\s*<input type="text" className="im-input" placeholder="Nhập tên..." value=\{form\.name\} onChange=\{\(event\) => setForm\(\{ \.\.\.form, name: event\.target\.value \}\)\} \/>\s*<\/div>/g;

if (!jsxContent.includes('Mã Phân Loại (Tùy chọn)')) {
  jsxContent = jsxContent.replace(regex, (match) => {
    return match + `\n              {modalType === 'type' && (
                <div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>Mã Phân Loại (Tùy chọn)</label>
                  <input type="text" className="im-input" placeholder="VD: U, UX, CF..." value={form.typeCode || ""} onChange={(event) => setForm({ ...form, typeCode: event.target.value })} />
                </div>
              )}`;
  });
  
  fs.writeFileSync(jsxPath, jsxContent, 'utf8');
  console.log('Added TypeCode field');
} else {
  console.log('Already added');
}

