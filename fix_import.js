const fs = require('fs');
const filePath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\MasterData.jsx';
let content = fs.readFileSync(filePath, 'utf8');

content = content.replace('Save\n} from "lucide-react";', 'Save,\n  Trash2\n} from "lucide-react";');
content = content.replace('Save\r\n} from "lucide-react";', 'Save,\r\n  Trash2\r\n} from "lucide-react";');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed imports');

