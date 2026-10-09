import { useState } from "react";
import { PackageOpen, Search } from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import "./PersonnelManagement.css";
import "./WarehouseManagement.css";

export default function SparePartManagement() {
  const [search, setSearch] = useState("");

  return (
    <div className="personnel-management-page warehouse-management-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="personnel-content wm-content">
          <section className="wm-page-header">
            <div>
              <div className="wm-eyebrow"><PackageOpen size={16} /> Quản lý linh kiện</div>
              <h1>Danh Sách Linh Kiện (Dự Kiến)</h1>
              <p>Theo dõi số lượng linh kiện thực tế trong kho.</p>
            </div>
          </section>

          <section className="wm-table-card">
            <div className="wm-toolbar">
              <label>
                <Search size={18} />
                <input 
                  type="search" 
                  value={search} 
                  onChange={(event) => setSearch(event.target.value)} 
                  placeholder="Tìm linh kiện..." 
                />
              </label>
            </div>
            <div className="wm-table-wrap">
              <table className="wm-table">
                <thead>
                  <tr>
                    <th>Mã linh kiện</th>
                    <th>Tên linh kiện</th>
                    <th>Số lượng</th>
                    <th>Đơn vị tính</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan="5" className="wm-empty">
                      <PackageOpen size={30} />Tính năng đang được phát triển. Dữ liệu linh kiện sẽ sớm được tích hợp.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

