const fs = require('fs');

const file = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/InstrumentManagement.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Add state for filters
content = content.replace(
  /const \[search, setSearch\] = useState\(""\);/,
  `const [search, setSearch] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterLocation, setFilterLocation] = useState("");`
);

// 2. Remove TÌNH TRẠNG filter entirely
content = content.replace(
  /<div className="im-filter-item">\s*<label>TAONH TRNG<\/label>[\s\S]*?<\/div>\s*<\/div>/,
  ''
);

// Actually, regex with weird characters might fail. Let's do it using exact match from what we know or just write a more robust regex.

