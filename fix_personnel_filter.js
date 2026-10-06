const fs = require('fs');

const filePath = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/PersonnelManagement.jsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replace the hardcoded role select options with dynamic ones
const oldSelect = /<select value=\{role\} onChange=\{\(e\) => setRole\(e\.target\.value\)\}>[\s\S]*?<\/select>/;
const newSelect = `<select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="all">Tất cả vai trò</option>
                  {roles.map((item) => (
                    <option key={item.roleId} value={item.displayName}>
                      {item.displayName}
                    </option>
                  ))}
                </select>`;

content = content.replace(oldSelect, newSelect);

fs.writeFileSync(filePath, content, 'utf8');
console.log("PersonnelManagement.jsx updated successfully.");

