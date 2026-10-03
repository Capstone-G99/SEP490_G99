import { useState } from "react";

export default function MasterData() {
  const [activeTab, setActiveTab] = useState<"types" | "brands" | "models">("types");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("type");
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const openModalWith = (type: string) => {
    setModalType(type);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const saveMasterData = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
        closeModal();
      }, 600);
    }, 700);
  };

  return (
    <div className="w-full bg-surface h-screen font-body-md text-body-md text-on-surface flex flex-col">
      <div className="flex flex-col w-full h-full">
        {/* Interactive Viewports Container */}
        <div className="p-3 md:p-5 max-w-[1600px] mx-auto w-full h-full flex flex-col gap-3">
          {/* 1. PAGE TITLE & ACTION HEADER GROUP */}
          <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-col">
              <div className="flex items-center gap-space-sm mb-space-xs">
                <span className="material-symbols-outlined text-secondary text-[26px]">dataset</span>
                <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-bold">
                  Quản Lý Danh Mục & Dữ Liệu Gốc
                </h1>

              </div>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-4xl">
                Thiết lập và quản lý từ điển danh mục hệ thống: Phân loại nhạc cụ, Hãng sản xuất/Maker, và Quy chuẩn kỹ thuật dòng Model (Tuân thủ nghiêm ngặt quy tắc kiểm soát trùng lặp).
              </p>
            </div>
            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-space-sm">
              <button
                onClick={() => openModalWith('type')}
                className="flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-primary text-on-primary font-label-md text-label-md hover:bg-inverse-surface shadow-sm transition-all duration-150" type="button">
                <span className="material-symbols-outlined text-[18px]">add</span>
                <span>+ Thêm Dữ Liệu Mới</span>
              </button>
              <button className="flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high transition-all" type="button">
                <span className="material-symbols-outlined text-[18px] text-secondary">file_upload</span>
                <span>Nạp Dữ Liệu Hàng Loạt (CSV/Excel)</span>
              </button>
              <button className="flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high transition-all" type="button">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">download</span>
                <span>Xuất Từ Điển (CSV)</span>
              </button>
            </div>
          </section>

          {/* 2. TOP METRIC SUMMARY CARDS (3 KPI BADGES) */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
            {/* Card 1: Instrument Types */}
            <div className="p-3 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="flex flex-col">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                    Phân Loại Nhạc Cụ (Instrument Types)
                  </span>
                  <div className="flex items-baseline gap-space-xs mt-space-xs">
                    <span className="font-display-lg text-display-lg text-on-surface font-bold tracking-tight">4</span>
                    <span className="font-label-md text-label-md text-on-surface-variant">Phân Loại Đang Kích Hoạt</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[24px]">piano</span>
                </div>
              </div>
              <div className="pt-space-md mt-space-sm flex items-center justify-between">
              </div>
            </div>
            {/* Card 2: Registered Brands */}
            <div className="p-3 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="flex flex-col">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                    Thương Hiệu / Maker Đã Đăng Ký
                  </span>
                  <div className="flex items-baseline gap-space-xs mt-space-xs">
                    <span className="font-display-lg text-display-lg text-on-surface font-bold tracking-tight">12</span>
                    <span className="font-label-md text-label-md text-on-surface-variant">Thương Hiệu Chính Hãng</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[24px]">verified</span>
                </div>
              </div>
              <div className="pt-space-md mt-space-sm flex items-center justify-between">
              </div>
            </div>
            {/* Card 3: Model Master Database */}
            <div className="p-3 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="flex flex-col">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                    Cơ Sở Dữ Liệu Model Mẫu
                  </span>
                  <div className="flex items-baseline gap-space-xs mt-space-xs">
                    <span className="font-display-lg text-display-lg text-on-surface font-bold tracking-tight">85</span>
                    <span className="font-label-md text-label-md text-on-surface-variant">Dòng Model Quy Chuẩn</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[24px]">table_chart</span>
                </div>
              </div>
              <div className="pt-space-md mt-space-sm flex items-center justify-between">
              </div>
            </div>
          </section>

          {/* 3. CATEGORY SEGMENTED TABS (NAVIGATION CONTROL) */}
          <section className="flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-space-xs p-1 rounded-xl bg-surface-container max-w-fit shadow-inner">
              <button
                onClick={() => setActiveTab('types')}
                className={`tab-btn flex items-center gap-space-xs px-space-md py-space-xs rounded-lg font-label-md text-label-md transition-all ${activeTab === 'types'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                <span className="material-symbols-outlined text-[18px]">category</span>
                <span>Phân Loại Nhạc Cụ (Instrument Types)</span>
                <span className={`font-code-sm text-code-sm px-1.5 py-0.2 rounded-full font-bold ${activeTab === 'types' ? 'bg-surface-container' : 'bg-surface-container-high'
                  }`}>4</span>
              </button>

              <button
                onClick={() => setActiveTab('brands')}
                className={`tab-btn flex items-center gap-space-xs px-space-md py-space-xs rounded-lg font-label-md text-label-md transition-all ${activeTab === 'brands'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                <span className="material-symbols-outlined text-[18px]">apartment</span>
                <span>Thương Hiệu & Hãng Sản Xuất (Brands & Makers)</span>
                <span className={`font-code-sm text-code-sm px-1.5 py-0.2 rounded-full font-bold ${activeTab === 'brands' ? 'bg-surface-container text-on-surface' : 'bg-surface-container-high'
                  }`}>12</span>
              </button>

              <button
                onClick={() => setActiveTab('models')}
                className={`tab-btn flex items-center gap-space-xs px-space-md py-space-xs rounded-lg font-label-md text-label-md transition-all ${activeTab === 'models'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                <span className="material-symbols-outlined text-[18px]">straighten</span>
                <span>Dòng Model & Thông Số Kỹ Thuật (Models & Specs)</span>
                <span className={`font-code-sm text-code-sm px-1.5 py-0.2 rounded-full font-bold ${activeTab === 'models' ? 'bg-surface-container text-on-surface' : 'bg-surface-container-high'
                  }`}>85</span>
              </button>
            </div>
          </section>

          {/* 4. TAB CONTENTS & DATA TABLES */}

          {/* TAB 1: PHÂN LOẠI NHẠC CỤ */}
          <div className={`tab-panel flex flex-col gap-3 flex-1 overflow-hidden min-h-[300px] ${activeTab !== 'types' ? 'hidden' : ''}`}>
            {/* Toolbar Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-lowest shadow-sm shrink-0">
              <div className="flex items-center gap-space-sm w-full sm:w-auto">
                <div className="relative flex-1 sm:w-80">
                  <span className="material-symbols-outlined absolute left-space-sm top-1/2 -translate-y-1/2 text-[18px] text-outline">search</span>
                  <input className="h-9 pl-9 pr-space-md w-full rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest" placeholder="Tìm kiếm tên phân loại, mã hoặc mô tả..." type="text" />
                </div>
                <select className="h-9 px-space-sm rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface focus:outline-none">
                  <option>Tất cả trạng thái</option>
                  <option>Hoạt động (Active)</option>
                  <option>Tạm ngưng</option>
                </select>
              </div>
              <button
                onClick={() => openModalWith('type')}
                className="flex items-center gap-space-xs px-space-md py-space-xs rounded-lg bg-secondary text-on-secondary font-label-md text-label-md hover:bg-secondary-container hover:text-on-secondary-container transition-all">
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                <span>+ Thêm Loại Nhạc Cụ</span>
              </button>
            </div>

            {/* Data Table */}
            <div className="rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col flex-1">
              <div className="overflow-x-auto overflow-y-auto flex-1">
                <table className="w-full text-left relative">
                  <thead className="sticky top-0 bg-surface-container-low z-10">
                    <tr className="bg-surface-container-low font-code-sm text-code-sm text-on-surface-variant uppercase tracking-wider">
                      <th className="py-space-sm px-space-md">Mã Phân Loại</th>
                      <th className="py-space-sm px-space-md">Tên Loại Nhạc Cụ</th>
                      <th className="py-space-sm px-space-md">Tồn Kho Liên Kết</th>
                      <th className="py-space-sm px-space-md">Quy Chuẩn Vòng Đời & Bảo Dưỡng</th>
                      <th className="py-space-sm px-space-md">Trạng Thái</th>
                      <th className="py-space-sm px-space-md">Mô Tả / Ghi Chú Kỹ Thuật</th>
                      <th className="py-space-sm px-space-md text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="font-body-sm text-body-sm text-on-surface">
                    {/* Row 1 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">TYPE-001</td>
                      <td className="py-space-md px-space-md font-label-md text-label-md font-bold text-on-surface">
                        <div className="flex items-center gap-space-xs">
                          <span className="material-symbols-outlined text-secondary text-[20px]">piano</span>
                          Piano Upright cũ (Acoustic)
                        </div>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">98 Cây trong kho</span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-label-sm text-label-sm px-space-xs py-1 rounded bg-secondary-fixed text-on-secondary-fixed font-semibold">
                          Cần Lên Dây & Bảo Dưỡng Nỉ
                        </span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">
                          Hoạt động (Active)
                        </span>
                      </td>
                      <td className="py-space-md px-space-md text-on-surface-variant max-w-xs truncate">
                        Đàn upright cơ qua sử dụng; kiểm soát vi khí hậu độ ẩm 42-47%
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <div className="flex items-center justify-end gap-space-xs">
                          <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm">Sửa</button>
                          <button className="px-space-xs py-1 rounded hover:bg-error-container text-error font-label-sm text-label-sm">Tạm Ngưng</button>
                        </div>
                      </td>
                    </tr>
                    {/* Row 2 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">TYPE-002</td>
                      <td className="py-space-md px-space-md font-label-md text-label-md font-bold text-on-surface">
                        <div className="flex items-center gap-space-xs">
                          <span className="material-symbols-outlined text-secondary text-[20px]">keyboard</span>
                          Piano điện cũ (Digital Piano)
                        </div>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">142 Cây trong kho</span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-label-sm text-label-sm px-space-xs py-1 rounded bg-surface-container-high text-on-surface font-semibold">
                          Kiểm Tra Mạch & Loa
                        </span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">
                          Hoạt động (Active)
                        </span>
                      </td>
                      <td className="py-space-md px-space-md text-on-surface-variant max-w-xs truncate">
                        Tập trung kiểm định nguồn điện 100V-220V, bo mạch âm sắc và cảm ứng phím
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <div className="flex items-center justify-end gap-space-xs">
                          <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm">Sửa</button>
                          <button className="px-space-xs py-1 rounded hover:bg-error-container text-error font-label-sm text-label-sm">Tạm Ngưng</button>
                        </div>
                      </td>
                    </tr>
                    {/* Row 3 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">TYPE-003</td>
                      <td className="py-space-md px-space-md font-label-md text-label-md font-bold text-on-surface">
                        <div className="flex items-center gap-space-xs">
                          <span className="material-symbols-outlined text-secondary text-[20px]">music_note</span>
                          Piano Grand cũ (Concert Grand)
                        </div>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">6 Cây trong kho</span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-label-sm text-label-sm px-space-xs py-1 rounded bg-secondary-fixed text-on-secondary-fixed font-semibold">
                          Bảo Dưỡng Soundboard & Pin-block
                        </span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">
                          Hoạt động (Active)
                        </span>
                      </td>
                      <td className="py-space-md px-space-md text-on-surface-variant max-w-xs truncate">
                        Đại dương cầm hòa nhạc; yêu cầu xe nâng chuyên dụng và phòng cách ly độ ẩm
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <div className="flex items-center justify-end gap-space-xs">
                          <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm">Sửa</button>
                          <button className="px-space-xs py-1 rounded hover:bg-error-container text-error font-label-sm text-label-sm">Tạm Ngưng</button>
                        </div>
                      </td>
                    </tr>
                    {/* Row 4 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">TYPE-004</td>
                      <td className="py-space-md px-space-md font-label-md text-label-md font-bold text-on-surface">
                        <div className="flex items-center gap-space-xs">
                          <span className="material-symbols-outlined text-secondary text-[20px]">queue_music</span>
                          Electone / Organ Nhà Thờ
                        </div>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">10 Cây trong kho</span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-label-sm text-label-sm px-space-xs py-1 rounded bg-surface-container-high text-on-surface font-semibold">
                          Kiểm Tra Bộ Đạp Pedal & Đĩa Mềm
                        </span>
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">
                          Hoạt động (Active)
                        </span>
                      </td>
                      <td className="py-space-md px-space-md text-on-surface-variant max-w-xs truncate">
                        Đàn phím 2 tầng kèm bàn đạp bass chân, kiểm tra cáp nguồn và ổ mềm MDR
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <div className="flex items-center justify-end gap-space-xs">
                          <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm">Sửa</button>
                          <button className="px-space-xs py-1 rounded hover:bg-error-container text-error font-label-sm text-label-sm">Tạm Ngưng</button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* TAB 2: THƯƠNG HIỆU & HÃNG SẢN XUẤT */}
          <div className={`tab-panel flex flex-col gap-3 flex-1 overflow-hidden min-h-[300px] ${activeTab !== 'brands' ? 'hidden' : ''}`}>
            {/* Toolbar Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-lowest shadow-sm shrink-0">
              <div className="flex items-center gap-space-sm w-full sm:w-auto">
                <div className="relative flex-1 sm:w-80">
                  <span className="material-symbols-outlined absolute left-space-sm top-1/2 -translate-y-1/2 text-[18px] text-outline">search</span>
                  <input className="h-9 pl-9 pr-space-md w-full rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none" placeholder="Tìm kiếm thương hiệu, xuất xứ..." type="text" />
                </div>
                <select className="h-9 px-space-sm rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface focus:outline-none">
                  <option>Tất cả xuất xứ</option>
                  <option>Nhật Bản (Japan)</option>
                  <option>Đức • Hoa Kỳ</option>
                </select>
              </div>
              <button
                onClick={() => openModalWith('brand')}
                className="flex items-center gap-space-xs px-space-md py-space-xs rounded-lg bg-secondary text-on-secondary font-label-md text-label-md hover:bg-secondary-container hover:text-on-secondary-container transition-all">
                <span className="material-symbols-outlined text-[18px]">add_business</span>
                <span>+ Thêm Hãng Sản Xuất</span>
              </button>
            </div>

            {/* Data Table */}
            <div className="rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col flex-1">
              <div className="overflow-x-auto overflow-y-auto flex-1">
                <table className="w-full text-left relative">
                  <thead className="sticky top-0 bg-surface-container-low z-10">
                  <tr className="bg-surface-container-low font-code-sm text-code-sm text-on-surface-variant uppercase tracking-wider">
                    <th className="py-space-sm px-space-md">Mã Hãng</th>
                    <th className="py-space-sm px-space-md">Tên Thương Hiệu</th>
                    <th className="py-space-sm px-space-md">Quốc Gia Xuất Xứ</th>
                    <th className="py-space-sm px-space-md">Tồn Kho Liên Kết</th>
                    <th className="py-space-sm px-space-md">Trạng Thái Master</th>
                    <th className="py-space-sm px-space-md text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="font-body-sm text-body-sm text-on-surface">
                  {/* Row 1 */}
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">BRD-001</td>
                    <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">YAMAHA</td>
                    <td className="py-space-md px-space-md">
                      <span className="inline-flex items-center gap-1 font-body-sm text-body-sm">
                        <span>🇯🇵</span> Nhật Bản (Hamamatsu)
                      </span>
                    </td>
                    <td className="py-space-md px-space-md font-semibold">112 Cây trong kho</td>
                    <td className="py-space-md px-space-md">
                      <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">Kích hoạt</span>
                    </td>
                    <td className="py-space-md px-space-md text-right">
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Chi tiết</button>
                    </td>
                  </tr>
                  {/* Row 2 */}
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">BRD-002</td>
                    <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">KAWAI</td>
                    <td className="py-space-md px-space-md">
                      <span className="inline-flex items-center gap-1 font-body-sm text-body-sm">
                        <span>🇯🇵</span> Nhật Bản (Shizuoka)
                      </span>
                    </td>
                    <td className="py-space-md px-space-md font-semibold">45 Cây trong kho</td>
                    <td className="py-space-md px-space-md">
                      <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">Kích hoạt</span>
                    </td>
                    <td className="py-space-md px-space-md text-right">
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Chi tiết</button>
                    </td>
                  </tr>
                  {/* Row 3 */}
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">BRD-003</td>
                    <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">STEINWAY & SONS</td>
                    <td className="py-space-md px-space-md">
                      <span className="inline-flex items-center gap-1 font-body-sm text-body-sm">
                        <span>🇩🇪</span> Đức / Hoa Kỳ
                      </span>
                    </td>
                    <td className="py-space-md px-space-md font-semibold">8 Cây trong kho</td>
                    <td className="py-space-md px-space-md">
                      <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">Kích hoạt</span>
                    </td>
                    <td className="py-space-md px-space-md text-right">
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Chi tiết</button>
                    </td>
                  </tr>
                  {/* Row 4 */}
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">BRD-004</td>
                    <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">KORG</td>
                    <td className="py-space-md px-space-md">
                      <span className="inline-flex items-center gap-1 font-body-sm text-body-sm">
                        <span>🇯🇵</span> Nhật Bản (Tokyo)
                      </span>
                    </td>
                    <td className="py-space-md px-space-md font-semibold">32 Cây trong kho</td>
                    <td className="py-space-md px-space-md">
                      <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">Kích hoạt</span>
                    </td>
                    <td className="py-space-md px-space-md text-right">
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Chi tiết</button>
                    </td>
                  </tr>
                  {/* Row 5 */}
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-space-md px-space-md font-code-sm text-code-sm font-semibold text-secondary">BRD-005</td>
                    <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">STEINMEYER</td>
                    <td className="py-space-md px-space-md">
                      <span className="inline-flex items-center gap-1 font-body-sm text-body-sm">
                        <span>🇯🇵</span> Nhật Bản
                      </span>
                    </td>
                    <td className="py-space-md px-space-md font-semibold">14 Cây trong kho</td>
                    <td className="py-space-md px-space-md">
                      <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">Kích hoạt</span>
                    </td>
                    <td className="py-space-md px-space-md text-right">
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      <button className="px-space-xs py-1 rounded hover:bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Chi tiết</button>
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>
            </div>
          </div>

          {/* TAB 3: DÒNG MODEL & THÔNG SỐ KỸ THUẬT */}
          <div className={`tab-panel flex flex-col gap-3 flex-1 overflow-hidden min-h-[300px] ${activeTab !== 'models' ? 'hidden' : ''}`}>
            {/* Toolbar Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-lowest shadow-sm shrink-0">
              <div className="flex flex-wrap items-center gap-space-sm w-full sm:w-auto">
                <div className="relative flex-1 sm:w-72">
                  <span className="material-symbols-outlined absolute left-space-sm top-1/2 -translate-y-1/2 text-[18px] text-outline">search</span>
                  <input className="h-9 pl-9 pr-space-md w-full rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none" placeholder="Tìm theo Model (U3H, LP380...)" type="text" />
                </div>
                <select className="h-9 px-space-sm rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface focus:outline-none">
                  <option>Tất cả Hãng (Brand)</option>
                  <option>YAMAHA</option>
                  <option>KAWAI</option>
                  <option>KORG</option>
                </select>
                <select className="h-9 px-space-sm rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface focus:outline-none">
                  <option>Tất cả Phân Loại</option>
                  <option>Piano Upright cũ</option>
                  <option>Piano điện cũ</option>
                  <option>Piano Grand cũ</option>
                </select>
              </div>
              <button
                onClick={() => openModalWith('model')}
                className="flex items-center gap-space-xs px-space-md py-space-xs rounded-lg bg-secondary text-on-secondary font-label-md text-label-md hover:bg-secondary-container hover:text-on-secondary-container transition-all">
                <span className="material-symbols-outlined text-[18px]">post_add</span>
                <span>+ Thêm Dòng Model Chuẩn</span>
              </button>
            </div>

            {/* Data Table */}
            <div className="rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col flex-1">
              <div className="overflow-x-auto overflow-y-auto flex-1">
                <table className="w-full text-left relative">
                  <thead className="sticky top-0 bg-surface-container-low z-10">
                    <tr className="bg-surface-container-low font-code-sm text-code-sm text-on-surface-variant uppercase tracking-wider">
                      <th className="py-space-sm px-space-md">Dòng Model</th>
                      <th className="py-space-sm px-space-md">Hãng • Loại</th>
                      <th className="py-space-sm px-space-md">Kích Thước Chuẩn (C x R x S)</th>
                      <th className="py-space-sm px-space-md">Màu Sắc Tiêu Chuẩn</th>
                      <th className="py-space-sm px-space-md">Tồn Kho Khả Dụng</th>
                      <th className="py-space-sm px-space-md">Ràng Buộc</th>
                      <th className="py-space-sm px-space-md text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="font-body-sm text-body-sm text-on-surface">
                    {/* Model 1 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">
                        U3H
                      </td>
                      <td className="py-space-md px-space-md">
                        <div className="font-label-md text-label-md font-semibold text-secondary">YAMAHA</div>
                        <div className="font-body-sm text-body-sm text-on-surface-variant">Piano Upright cơ</div>
                      </td>
                      <td className="py-space-md px-space-md font-code-sm text-code-sm">
                        131 cm × 153 cm × 65 cm
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">Đen bóng (Polished Ebony)</span>
                      </td>
                      <td className="py-space-md px-space-md font-bold text-secondary">
                        34 Cây
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">✓ Duy nhất trong YAMAHA</span>
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      </td>
                    </tr>
                    {/* Model 2 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">
                        U2H
                      </td>
                      <td className="py-space-md px-space-md">
                        <div className="font-label-md text-label-md font-semibold text-secondary">YAMAHA</div>
                        <div className="font-body-sm text-body-sm text-on-surface-variant">Piano Upright cơ</div>
                      </td>
                      <td className="py-space-md px-space-md font-code-sm text-code-sm">
                        127 cm × 150 cm × 61 cm
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">Đen bóng (Polished Ebony)</span>
                      </td>
                      <td className="py-space-md px-space-md font-bold text-secondary">
                        18 Cây
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">✓ Duy nhất trong YAMAHA</span>
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      </td>
                    </tr>
                    {/* Model 3 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">
                        C660C
                      </td>
                      <td className="py-space-md px-space-md">
                        <div className="font-label-md text-label-md font-semibold text-secondary">KAWAI</div>
                        <div className="font-body-sm text-body-sm text-on-surface-variant">Piano điện cũ</div>
                      </td>
                      <td className="py-space-md px-space-md font-code-sm text-code-sm">
                        92 cm × 138 cm × 48 cm
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">Nâu vân gỗ (Rosewood)</span>
                      </td>
                      <td className="py-space-md px-space-md font-bold text-secondary">
                        12 Cây
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">✓ Duy nhất trong KAWAI</span>
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      </td>
                    </tr>
                    {/* Model 4 */}
                    <tr className="hover:bg-surface-container-low transition-colors">
                      <td className="py-space-md px-space-md font-headline-sm text-headline-sm font-bold text-on-surface">
                        LP380Red
                      </td>
                      <td className="py-space-md px-space-md">
                        <div className="font-label-md text-label-md font-semibold text-secondary">KORG</div>
                        <div className="font-body-sm text-body-sm text-on-surface-variant">Piano điện cũ</div>
                      </td>
                      <td className="py-space-md px-space-md font-code-sm text-code-sm">
                        77 cm × 135 cm × 35 cm
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container text-on-surface font-semibold">Đỏ Thể Thao (Red Velvet)</span>
                      </td>
                      <td className="py-space-md px-space-md font-bold text-secondary">
                        7 Cây
                      </td>
                      <td className="py-space-md px-space-md">
                        <span className="font-code-sm text-code-sm px-space-xs py-0.5 rounded bg-surface-container-highest text-secondary font-bold">✓ Duy nhất trong KORG</span>
                      </td>
                      <td className="py-space-md px-space-md text-right">
                        <button className="px-space-xs py-1 rounded hover:bg-surface-container text-secondary font-label-sm text-label-sm font-semibold">Sửa</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. ADD / EDIT MASTER ITEM MODAL (CONFIGURE MASTER DATA ENTRY) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-space-md transition-opacity">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-space-md border-b border-surface-container flex items-center justify-between bg-surface-container-lowest">
              <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
                {modalType === 'type' ? 'Thêm Phân Loại Nhạc Cụ Mới' :
                  modalType === 'brand' ? 'Thêm Hãng Sản Xuất Mới' :
                    'Thêm Dòng Model Chuẩn Mới'}
              </h2>
              <button onClick={closeModal} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-space-md flex-1 overflow-y-auto">
              <p className="text-on-surface-variant font-body-sm text-body-sm mb-4">
                Sử dụng form này để chuẩn hóa dữ liệu Master Data. Vui lòng nhập thông tin chính xác.
              </p>

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Tên / Mã Dữ Liệu</label>
                  <input type="text" className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface focus:border-secondary focus:outline-none" placeholder="Nhập tên..." />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Mô tả / Ghi chú</label>
                  <textarea className="p-3 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface focus:border-secondary focus:outline-none" rows={3} placeholder="Ghi chú kỹ thuật..."></textarea>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-space-md border-t border-surface-container flex items-center justify-end gap-space-sm bg-surface-container-lowest">
              <button
                onClick={closeModal}
                className="px-space-md py-space-sm rounded-lg hover:bg-surface-container text-on-surface font-label-md text-label-md transition-all">
                Hủy bỏ
              </button>
              <button
                onClick={saveMasterData}
                disabled={isSaving || isSaved}
                className="flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-primary text-on-primary font-label-md text-label-md hover:bg-inverse-surface shadow-sm transition-all disabled:opacity-70">
                {isSaving ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">refresh</span>
                    <span>Đang thẩm định...</span>
                  </>
                ) : isSaved ? (
                  <>
                    <span className="material-symbols-outlined text-[18px]">check</span>
                    <span>Đã Lưu Chuẩn Hóa!</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">save</span>
                    <span>Lưu Dữ Liệu Master</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
