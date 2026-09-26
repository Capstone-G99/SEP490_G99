import { useState } from "react";

export default function SupplierBatchManagement() {
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSynced, setIsSynced] = useState(false);

  const toggleModal = (show: boolean) => {
    setIsMappingModalOpen(show);
  };

  const handleSync = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      setIsSynced(true);
      setTimeout(() => {
        setIsSynced(false);
        toggleModal(false);
      }, 1000);
    }, 800);
  };

  return (
    <div className="w-full bg-background min-h-full font-body-md text-body-md text-on-surface antialiased flex flex-col">
      <div className="flex flex-col w-full px-space-lg py-space-lg space-y-space-md max-w-[1600px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md pb-space-xs">
          <div className="space-y-1">
            <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">Quản Lý Nhà Cung Cấp & Lô Hàng</h1>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-4xl">
              Quản lý lô đàn piano đã qua sử dụng nhập từ đối tác (Epco, Takato, Hamana), điều phối mã lô (Ep 17, Ep 18, Takato 6) và tự động ánh xạ cấu trúc bảng tính Excel vào cơ sở dữ liệu nhạc cụ chuẩn hóa.
            </p>
          </div>
          <div className="flex items-center gap-space-sm flex-wrap shrink-0">
            <button className="px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container-high transition-all shadow-sm flex items-center gap-2 font-label-md text-label-md" type="button">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">file_download</span>
              <span>Xuất Dữ Liệu Lô Hàng (CSV)</span>
            </button>
            <button
              onClick={() => toggleModal(true)}
              className="px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container transition-all shadow-sm flex items-center gap-2 font-label-md text-label-md group" type="button">
              <span className="w-2 h-2 rounded-full bg-secondary-container animate-ping"></span>
              <span className="material-symbols-outlined text-[18px] text-secondary">table_view</span>
              <span>📥 Nhập Dữ Liệu Excel Thông Minh</span>
              <span className="px-1.5 py-0.2 rounded bg-secondary-fixed text-on-secondary-fixed font-code-sm text-code-sm font-bold">Tự Động</span>
            </button>
            <button className="px-4 py-2 rounded bg-primary-container text-surface-container-lowest hover:bg-tertiary-container transition-all shadow-sm flex items-center gap-2 font-label-md text-label-md" type="button">
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span>+ Tạo Lô Hàng Mới</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
          <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Đối Tác Xuất Xưởng</span>
                <div className="font-headline-md text-headline-md font-bold text-on-surface">3 Đối Tác Chính</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container">
                <span className="material-symbols-outlined text-[22px]">domain</span>
              </div>
            </div>

          </div>
          <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Lô Đã Ghi Danh Vào Hệ Thống</span>
                <div className="font-headline-md text-headline-md font-bold text-on-surface">12 Lô Hàng</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container">
                <span className="material-symbols-outlined text-[22px]">warehouse</span>
              </div>
            </div>
            <div className="mt-space-sm pt-space-xs flex items-center justify-between text-on-surface-variant">
            </div>
          </div>
          <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Tổng Số Lượng Tiếp Nhận</span>
                <div className="font-headline-md text-headline-md font-bold text-on-surface">250 Đơn Vị Đã Nhận</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container">
                <span className="material-symbols-outlined text-[22px]">piano</span>
              </div>
            </div>
            <div className="mt-space-sm pt-space-xs flex items-center gap-2">
              <span className="font-code-sm text-code-sm px-1.5 py-0.5 rounded bg-surface-container text-on-surface">142 Digital</span>
              <span className="font-code-sm text-code-sm px-1.5 py-0.5 rounded bg-surface-container text-on-surface">98 Upright</span>
              <span className="font-code-sm text-code-sm px-1.5 py-0.5 rounded bg-surface-container text-on-surface">10 Electone</span>
            </div>
          </div>
          <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold">Chưa Mở Thùng (Nguyên Kiện)</span>
                <div className="font-headline-md text-headline-md font-bold text-on-surface">18 Đơn Vị Nguyên Kiện</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary-fixed flex items-center justify-center text-secondary">
                <span className="material-symbols-outlined text-[22px]">inventory</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm space-y-space-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-space-sm">
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Nhà Cung Cấp</label>
              <div className="relative">
                <select className="w-full h-9 pl-3 pr-8 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded appearance-none focus:outline-none focus:ring-1 focus:ring-secondary-container">
                  <option>Tất cả NCC</option>
                  <option value="Epco" selected>Epco (Nhật Bản)</option>
                  <option>Takato Piano Logistics</option>
                  <option>Hamana Acoustic Works</option>
                  <option>Khách lẻ thu mua (Domestic)</option>
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[18px] text-on-surface-variant">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Mã Lô Hàng</label>
              <div className="relative">
                <select className="w-full h-9 pl-3 pr-8 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded appearance-none focus:outline-none focus:ring-1 focus:ring-secondary-container">
                  <option>Tất cả Mã Lô</option>
                  <option value="Ep 18" selected>Ep 18 (Đang hoạt động)</option>
                  <option>Ep 17</option>
                  <option>Takato 6</option>
                  <option>Takato 4</option>
                  <option>Ep 28</option>
                  <option>Hmn3</option>
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[18px] text-on-surface-variant">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Phân Loại Nhạc Cụ</label>
              <div className="relative">
                <select className="w-full h-9 pl-3 pr-8 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded appearance-none focus:outline-none focus:ring-1 focus:ring-secondary-container">
                  <option>Tất cả phân loại</option>
                  <option>Piano Upright cũ</option>
                  <option>Piano điện cũ (Digital)</option>
                  <option>Electone 2 tầng</option>
                  <option>Grand Piano Concert</option>
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[18px] text-on-surface-variant">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Thương Hiệu (Maker)</label>
              <div className="relative">
                <select className="w-full h-9 pl-3 pr-8 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded appearance-none focus:outline-none focus:ring-1 focus:ring-secondary-container">
                  <option>Tất cả thương hiệu</option>
                  <option>YAMAHA</option>
                  <option>KAWAI</option>
                  <option>KORG</option>
                  <option>STEINMEYER</option>
                  <option>VICTOR</option>
                  <option>ETERNA</option>
                  <option>ATLAS</option>
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[18px] text-on-surface-variant">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Tình Trạng Vật Lý</label>
              <div className="relative">
                <select className="w-full h-9 pl-3 pr-8 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded appearance-none focus:outline-none focus:ring-1 focus:ring-secondary-container">
                  <option>Tất cả tình trạng</option>
                  <option>Nguyên Kiện</option>
                  <option>Đã Kiểm Định Acoustic</option>
                  <option>Đang Phục Chế Phím/Action</option>
                  <option>Sẵn Sàng Xuất Showroom</option>
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[18px] text-on-surface-variant">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <label className="font-label-sm text-label-sm text-on-surface-variant font-medium">Tìm Kiếm Trực Tiếp</label>
              <div className="relative">
                <input className="w-full h-9 pl-8 pr-3 bg-surface-container-low text-on-surface font-body-sm text-body-sm rounded placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-secondary-container" placeholder="Serial 2278357, U2H, Kim Phượng..." type="text" />
                <span className="material-symbols-outlined absolute left-2.5 top-2 text-[18px] text-on-surface-variant">search</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 2xl:grid-cols-12 gap-space-md items-start">
          <div className="2xl:col-span-5 flex flex-col rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden">
            <div className="px-space-md py-3.5 bg-surface-container-high/40 flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <span className="material-symbols-outlined text-primary-container text-[20px]">dataset</span>
                <span className="font-headline-sm text-headline-sm text-on-surface font-bold">Danh Sách Lô Hàng</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container font-code-sm text-code-sm text-on-surface font-semibold">6 Lô Hiển Thị</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
                    <th className="py-2.5 px-3">Mã Lô</th>
                    <th className="py-2.5 px-3">Nhà Cung Cấp</th>
                    <th className="py-2.5 px-2">SL</th>
                    <th className="py-2.5 px-3">Tình Trạng</th>
                    <th className="py-2.5 px-3 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container">
                  <tr className="bg-surface-variant/40 hover:bg-surface-variant/60 transition-colors cursor-pointer group">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-secondary-container"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Ep 18</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Lô 22-Q4</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-primary-container text-surface-container-lowest font-label-sm text-label-sm font-bold">Epco JP</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">15 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-code-sm text-code-sm font-semibold w-max">Nguyên Kiện</span>
                        <span className="font-label-sm text-label-sm text-secondary font-bold">100% Đã thu tiền</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-bold shadow-sm inline-flex items-center gap-1" type="button">
                        <span>Chi Tiết</span>
                        <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors cursor-pointer">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-transparent"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Ep 17</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Lô 18-Q3</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-primary-container text-surface-container-lowest font-label-sm text-label-sm font-bold">Epco JP</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">12 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-code-sm text-code-sm font-medium">Đã Mở Kiện</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm transition-colors" type="button">
                        Xem Lô
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors cursor-pointer">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-transparent"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Takato 6</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Container TK-09</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary-container font-label-sm text-label-sm font-bold">Takato</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">22 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-code-sm text-code-sm font-medium">Đang Phục Chế</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm transition-colors" type="button">
                        Xem Lô
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors cursor-pointer">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-transparent"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Hmn3</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Acoustic Lot 03</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-tertiary-container text-surface-container-lowest font-label-sm text-label-sm font-bold">Hamana</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">8 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-code-sm text-code-sm font-semibold">Nguyên Kiện</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm transition-colors" type="button">
                        Xem Lô
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors cursor-pointer">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-transparent"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Takato 4</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Logistics TK-04</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary-container font-label-sm text-label-sm font-bold">Takato</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">19 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-code-sm text-code-sm font-medium">Hoàn Tất Bán</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm transition-colors" type="button">
                        Xem Lô
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors cursor-pointer">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-6 rounded-full bg-transparent"></span>
                        <div className="flex flex-col">
                          <span className="font-code-sm text-code-sm font-bold text-on-surface tracking-wide">Ep 28</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">Special Grand Series</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-primary-container text-surface-container-lowest font-label-sm text-label-sm font-bold">Epco JP</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-code-sm text-code-sm font-bold text-on-surface">14 Cây</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-code-sm text-code-sm font-medium">Sẵn Sàng</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button className="px-2 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm transition-colors" type="button">
                        Xem Lô
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="p-space-sm bg-surface-container-low flex items-center justify-between">
              <span className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-secondary">verified</span>
                Lô đang chọn: <strong>Ep 18 (Epco)</strong>
              </span>
              <button className="px-2.5 py-1 rounded bg-surface-container-lowest hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm flex items-center gap-1" type="button">
              </button>
            </div>
          </div>

          <div className="2xl:col-span-7 flex flex-col rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden">
            <div className="p-space-md bg-surface-container-high/60 flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[22px]">table_rows</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Chi Tiết Lô Hàng & Vòng Đời Nhạc Cụ</h2>
                  <span className="px-2 py-0.5 rounded bg-primary-container text-surface-container-lowest font-code-sm text-code-sm font-bold">Batch: Ep 18</span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  NCC: Epco (Japan) • 15 Nhạc cụ từ ánh xạ Excel • Định giá lô: <strong className="text-on-surface">185.000.000 ₫</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-1 rounded bg-surface-container text-on-surface font-code-sm text-code-sm font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-secondary">check_circle</span>
                  Đã kiểm định QC: 15/15
                </span>
                <button className="w-8 h-8 rounded hover:bg-surface-container-highest flex items-center justify-center text-on-surface-variant transition-colors" title="Đóng ngăn kéo" type="button">
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
              <table className="w-full text-left text-body-sm border-collapse min-w-[950px]">
                <thead className="sticky top-0 bg-surface-container z-10">
                  <tr className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface">
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-2">Nguồn (ư)</th>
                    <th className="py-2.5 px-2">Lô</th>
                    <th className="py-2.5 px-3">Loại Nhạc Cụ</th>
                    <th className="py-2.5 px-3">Maker</th>
                    <th className="py-2.5 px-3">Model</th>
                    <th className="py-2.5 px-3">Serial</th>
                    <th className="py-2.5 px-3">Màu / Size</th>
                    <th className="py-2.5 px-3">Giá Vốn</th>
                    <th className="py-2.5 px-3">Khách Hàng</th>
                    <th className="py-2.5 px-3">Thu Tiền</th>
                    <th className="py-2.5 px-3">Trạng Thái Kho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container font-body-sm">
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">5114</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano Upright cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">YAMAHA</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">U2H</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>2278357</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">BLACK(P) / 127cm</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">18.000.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">Kim Phượng</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm font-bold">Đã Bán / Nguyên Kiện</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors bg-surface-container-low/30">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">4790</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano Upright cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">STEINMEYER</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">TS100</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>910506</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">BLK / 123cm</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">8.000.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">Âm nhạc Đô thăng</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-label-sm text-label-sm font-medium">Đang Sửa Chữa</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">5272</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano Upright cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">YAMAHA</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">U3H</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>2025624</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">BLACK(P) / 131cm</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">24.500.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">Âm nhạc Đô thăng</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Sẵn Sàng Bán</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors bg-surface-container-low/30">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">4821</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano Upright cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">VICTOR</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">V-102</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>000237</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">WALNUT / 125cm</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">14.000.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">A Thành (Hải Phòng)</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm font-bold">Đã Bán / Nguyên Kiện</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">5201</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano điện cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">KORG</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">LP380Red</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>018442</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">RED / Slim 88</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">6.500.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">Đại lý Piano Nam Định</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Sẵn Sàng Bán</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-surface-container-low transition-colors bg-surface-container-low/30">
                    <td className="py-2.5 px-3 font-code-sm text-code-sm text-on-surface-variant">5204</td>
                    <td className="py-2.5 px-2 font-medium text-on-surface">Epco</td>
                    <td className="py-2.5 px-2"><span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-code-sm text-code-sm">Ep 18</span></td>
                    <td className="py-2.5 px-3 text-on-surface">Piano Upright cũ</td>
                    <td className="py-2.5 px-3 font-bold text-on-surface">KAWAI</td>
                    <td className="py-2.5 px-3 font-semibold text-secondary">BL-61</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 font-code-sm text-code-sm font-bold text-on-surface bg-surface-container-low px-1.5 py-0.5 rounded w-max">
                        <span>884102</span>
                        <span className="material-symbols-outlined text-[14px] text-secondary">verified</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">BLACK(P) / 132cm</td>
                    <td className="py-2.5 px-3 font-code-sm text-code-sm font-semibold text-on-surface">22.000.000 ₫</td>
                    <td className="py-2.5 px-3 font-medium text-on-surface">Showroom Q1 - HCM</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface font-code-sm text-code-sm font-semibold">Đã thu tiền</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Trưng Bày Showroom</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="p-space-md bg-surface-container-high/40 flex flex-col sm:flex-row items-center justify-between gap-space-sm">
              <div className="flex items-center gap-2">
                <span className="font-code-sm text-code-sm text-on-surface-variant">Tổng 6 / 15 cây hiển thị</span>
                <span className="w-1 h-1 rounded-full bg-outline-variant"></span>
              </div>
              <div className="flex items-center gap-space-sm w-full sm:w-auto justify-end">
                <button className="px-3 py-1.5 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md flex items-center gap-1.5" type="button">
                  <span className="material-symbols-outlined text-[16px]">file_save</span>
                  <span>Xuất Excel Cây Đàn Này (XLSX)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isMappingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-space-md transition-opacity">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-space-md border-b border-surface-container flex items-center justify-between bg-surface-container-lowest">
              <h2 className="font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">table_view</span>
                Nhập Dữ Liệu Excel Thông Minh
              </h2>
              <button onClick={() => toggleModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-space-md flex-1 overflow-y-auto space-y-4">
              <p className="text-on-surface-variant font-body-sm text-body-sm">
                Tải lên file Excel để tự động ánh xạ và thêm dữ liệu vào lô hàng. Hệ thống sẽ kiểm tra mã tham chiếu theo chuẩn từ điển.
              </p>

              <div className="flex flex-col gap-1 border-2 border-dashed border-outline-variant rounded-xl p-8 items-center justify-center bg-surface-container-low/50 hover:bg-surface-container-low transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[32px] text-on-surface-variant">upload_file</span>
                <span className="font-label-md text-label-md text-on-surface font-semibold mt-2">Chọn file Excel (.xlsx)</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">Kéo thả file vào đây hoặc click để duyệt</span>
              </div>
            </div>

            <div className="p-space-md border-t border-surface-container flex items-center justify-end gap-space-sm bg-surface-container-lowest">
              <button
                onClick={() => toggleModal(false)}
                className="px-space-md py-space-sm rounded-lg hover:bg-surface-container text-on-surface font-label-md text-label-md transition-all">
                Hủy bỏ
              </button>
              <button
                onClick={handleSync}
                disabled={isSyncing || isSynced}
                className="flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-secondary text-on-secondary font-label-md text-label-md hover:bg-secondary-container hover:text-on-secondary-container shadow-sm transition-all disabled:opacity-70">
                {isSyncing ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">refresh</span>
                    <span>Đang Đồng Bộ 15 Cây...</span>
                  </>
                ) : isSynced ? (
                  <>
                    <span className="material-symbols-outlined text-[18px]">done</span>
                    <span>Đồng Bộ Thành Công!</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">sync</span>
                    <span>Bắt đầu Import</span>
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
