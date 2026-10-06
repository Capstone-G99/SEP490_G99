const fs = require('fs');
const filePath = 'D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/InstrumentManagement.jsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add state variables
content = content.replace(
  'const [search, setSearch] = useState("");',
  `const [search, setSearch] = useState("");\n  const [filterBrand, setFilterBrand] = useState("");\n  const [filterStatus, setFilterStatus] = useState("");\n  const [filterLocation, setFilterLocation] = useState("");`
);

// 2. Replace the im-filter-grid completely
const newFilterGrid = `<div className="im-filter-grid">
                <div className="im-filter-item">
                  <label>THƯƠNG HIỆU</label>
                  <div className="im-select-wrapper">
                    <select className="im-select" value={filterBrand} onChange={(e) => setFilterBrand(e.target.value)}>
                      <option value="">Tất cả Thương hiệu</option>
                      {catalogs.brands.map(b => <option key={b.brandId} value={b.brandName}>{b.brandName}</option>)}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>TRẠNG THÁI</label>
                  <div className="im-select-wrapper">
                    <select className="im-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                      <option value="">Tất cả Trạng thái</option>
                      <option value="CÓ SẴN">Có sẵn</option>
                      <option value="ĐANG SỬA CHỮA">Đang sửa chữa</option>
                      <option value="ĐANG LƯU KHO">Đang lưu kho</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>VỊ TRÍ</label>
                  <div className="im-select-wrapper">
                    <select className="im-select" value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)}>
                      <option value="">Tất cả Vị trí</option>
                      {catalogs.locations.map(l => <option key={l.locationId} value={l.locationId}>{l.locationCode}</option>)}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>`;

content = content.replace(/<div className="im-filter-grid">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<div className="im-table-card">/, newFilterGrid + '\n            </div>\n\n            <div className="im-table-card">');

// 3. Filter data before mapping
content = content.replace(
  /\{data\.map\(\(item\) => \(/g,
  `{data.filter(item => {
                      if (filterBrand && item.brand !== filterBrand) return false;
                      if (filterStatus && item.status !== filterStatus) return false;
                      if (filterLocation && item.locationId !== Number(filterLocation)) return false;
                      return true;
                    }).map((item) => (`
);

fs.writeFileSync(filePath, content, 'utf8');
console.log("InstrumentManagement.jsx updated successfully.");

