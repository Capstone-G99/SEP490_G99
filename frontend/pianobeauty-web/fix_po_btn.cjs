const fs = require('fs');
const file = 'src/pages/admin/SupplierBatchManagement.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'onClick={() => navigate("/supplier-batch-management/create")}>\n                  <PlusCircle size={18} color="#ffffff" />\n                  <span>Tạo Đơn Đặt Hàng</span>',
    'onClick={() => {\n                  alert("Bắt buộc phải tạo đơn đặt hàng từ Đề xuất mua hàng (Purchase Proposal).");\n                  navigate("?tab=proposals", { replace: true });\n                }}>\n                  <PlusCircle size={18} color="#ffffff" />\n                  <span>Tạo Đơn Đặt Hàng</span>'
);

fs.writeFileSync(file, content);
console.log("Updated PO Button");
