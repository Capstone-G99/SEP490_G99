const fs = require('fs');
const file = 'src/pages/admin/PurchaseProposalDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    '<tr><th>STT</th><th>Loại đàn</th><th>Model</th><th>Tên đàn</th><th>Số lượng</th><th>Ghi chú</th></tr>',
    '<tr><th>STT</th><th>Loại đàn</th><th>Model</th><th>Tên đàn</th><th>Số lượng</th><th>Giá nhập</th><th>Ghi chú</th></tr>'
);

content = content.replace(
    /<td className="sbm-text-bold">\{item.recommendedQuantity\} cây<\/td>\r?\n\s*<td>\{item.note \|\| "—"\}<\/td>/,
    '<td className="sbm-text-bold">{item.recommendedQuantity} cây</td>\n                            <td>{new Intl.NumberFormat("vi-VN").format(item.purchasePrice || 0)} đ</td>\n                            <td>{item.note || "—"}</td>'
);

content = content.replace(
    'colSpan="6"',
    'colSpan="7"'
);

fs.writeFileSync(file, content);
console.log("Updated Details");
