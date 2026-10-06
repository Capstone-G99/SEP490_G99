const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/manager/InventoryTaskAssignment.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// Replace the panel heading and add the refresh button into the toolbar
const targetSection = `            <div className="stocktake-panel-heading stocktake-list-heading">
              <div>
                <h2>Danh sách nhiệm vụ</h2>
                <p>Theo dõi tiến độ và xem báo cáo kiểm kê.</p>
              </div>
              <button
                type="button"
                className="stocktake-icon-btn"
                title="Tải lại dữ liệu"
                onClick={refresh}
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="stocktake-toolbar">
              <div className="stocktake-search">`;

const replacement = `            <div className="stocktake-panel-heading stocktake-list-heading">
              <div>
                <h2>Danh sách nhiệm vụ</h2>
                <p>Theo dõi tiến độ và xem báo cáo kiểm kê.</p>
              </div>
            </div>

            <div className="stocktake-toolbar">
              <button
                type="button"
                className="stocktake-icon-btn"
                title="Tải lại dữ liệu"
                onClick={refresh}
              >
                <RefreshCw size={17} />
              </button>
              <div className="stocktake-search">`;

content = content.replace(targetSection, replacement);
fs.writeFileSync(filePath, content, 'utf8');
console.log('Done');

