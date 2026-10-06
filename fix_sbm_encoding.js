const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const replacements = {
  "Qun LA NhA Cung Cp &amp; LA' HAng": "Quản Lý Nhà Cung Cấp & Lô Hàng",
  "Qun lA danh sAch nhA cung cp, thA'ng tin liAn h vA theo dAi cAc `t tip nhn nhc c nguyAn lA' t ``i tAc.": "Quản lý danh sách nhà cung cấp, thông tin liên hệ và theo dõi các đợt tiếp nhận nhạc cụ nguyên lô từ đối tác.",
  "Xut D_ Liu LA' HAng (CSV)": "Xuất Dữ Liệu Lô Hàng (CSV)",
  "Nh-p D_ Liu Excel ThA'ng Minh": "Nhập Dữ Liệu Excel Thông Minh",
  "Tip Nh-n Nhc C (M>i/Cc)": "Tiếp Nhận Nhạc Cụ (Mới/Cũ)",
  "To LA' HAng M>i": "Tạo Lô Hàng Mới",
  "?`i TAc Xut XYng": "Đối Tác Xuất Xưởng",
  "LA' ?A Ghi Danh VAo H Th`ng": "Lô Đã Ghi Danh Vào Hệ Thống",
  "T ng S` Lng Tip Nh-n": "Tổng Số Lượng Tiếp Nhận",
  "Cha MY ThA1ng (NguyAn Kin)": "Chưa Mở Thùng (Nguyên Kiện)",
  "Danh SAch LA' HAng": "Danh Sách Lô Hàng",
  "Chi Tit LA' HAng & VAng ??i Nhc C": "Chi Tiết Lô Hàng & Vòng Đời Nhạc Cụ",
  "MA LA'": "Mã Lô",
  "NhA Cung Cp": "Nhà Cung Cấp",
  "TAnh Trng": "Tình Trạng",
  "Thao TAc": "Thao Tác",
  "Trng ThAi Kho": "Trạng Thái Kho",
  "nhc c": "nhạc cụ",
  "Tt c nhA cung cp": "Tất cả nhà cung cấp",
  "L?c nhA cung cp...": "Lọc nhà cung cấp...",
  "LA' m>i nht": "Lô mới nhất",
  "Tt c MA LA'": "Tất cả Mã Lô",
  "Xut Excel CAy ?An NAy": "Xuất Excel Cây Đàn Này",
  "Chi tit": "Chi tiết",
  "To lA' hAng m>i": "Tạo lô hàng mới",
  "NhA cung cp": "Nhà cung cấp",
  "Ngu\"n": "Nguồn",
  "Ghi chA": "Ghi chú",
  "Ch?n nhA cung cp": "Chọn nhà cung cấp",
  "H y": "Hủy",
  "Lu": "Lưu"
};

for (const [bad, good] of Object.entries(replacements)) {
  content = content.replaceAll(bad, good);
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed encoding in SupplierBatchManagement.jsx');

