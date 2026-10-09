const fs = require('fs');
const file = 'src/pages/admin/PurchaseProposalDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    '<tr><th>STT</th><th>Loại đàn</th><th>Model</th><th>Tên đàn</th><th>Số lượng</th><th>Giá nhập</th><th>Ghi chú</th></tr>',
    '<tr><th>STT</th><th>Loại đàn</th><th>Model</th><th>Tên đàn</th><th>Tình trạng</th><th>Số lượng</th><th>Giá nhập</th><th>Ghi chú</th></tr>'
);

content = content.replace(
    /<td className="sbm-text-bold">\{item.instrumentName\}<\/td>\r?\n\s*<td className="sbm-text-bold">\{item.recommendedQuantity\} cây<\/td>/,
    '<td className="sbm-text-bold">{item.instrumentName}</td>\n                            <td>{item.condition === "Used" ? "Đàn cũ" : "Đàn mới"}</td>\n                            <td className="sbm-text-bold">{item.recommendedQuantity} cây</td>'
);

content = content.replace(
    'colSpan="7"',
    'colSpan="8"'
);

fs.writeFileSync(file, content);
console.log("Updated Details");

