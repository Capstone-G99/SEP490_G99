import { useState, useEffect } from "react";
import type { Route } from "./+types/instrument-management";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" }
];

export function meta({ }: Route.MetaArgs) {
  return [
    { title: "Piano Tech Manager - Quản Lý Đàn" },
    { name: "description", content: "Hệ thống theo dõi & quản lý tiến độ sửa chữa, bảo dưỡng thiết bị chuẩn PMIMS" },
  ];
}

type Condition = "Tốt" | "Trung bình" | "Hư hỏng";
type Status = "CÓ SẴN" | "ĐANG SỬA CHỮA" | "ĐANG LƯU KHO";

interface Instrument {
  id: string;
  brand: string;
  name: string;
  model: string;
  serial: string;
  condition: Condition;
  status: Status;
  location: string;
  updatedAt: string;
  image?: string;
}

const mockData: Instrument[] = [
  { id: "PB-1024", brand: "Yamaha", name: "YAMAHA U1", model: "U1", serial: "YU123456", condition: "Tốt", status: "CÓ SẴN", location: "A-01-02", updatedAt: "19/05/2024" },
  { id: "PB-1025", brand: "Steinway & Sons", name: "STEINWAY & SONS MODEL D", model: "Model D", serial: "SS598231", condition: "Hư hỏng", status: "ĐANG SỬA CHỮA", location: "Xưởng SC-01", updatedAt: "18/05/2024" },
  { id: "PB-1026", brand: "Kawai", name: "KAWAI K-300", model: "K-300", serial: "KW271822", condition: "Tốt", status: "ĐANG LƯU KHO", location: "Kho 2-04", updatedAt: "20/05/2024" },
  { id: "PB-1027", brand: "Bösendorfer", name: "BÖSENDORFER 214VC", model: "214VC", serial: "BD51092", condition: "Trung bình", status: "CÓ SẴN", location: "Showroom-01", updatedAt: "21/05/2024" },
  { id: "PB-1028", brand: "Yamaha", name: "YAMAHA C7X", model: "C7X", serial: "YU998877", condition: "Tốt", status: "CÓ SẴN", location: "A-02-01", updatedAt: "22/05/2024" },
];

export default function InstrumentManagement() {
  const [data, setData] = useState<Instrument[]>(mockData);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Instrument | null>(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<Instrument | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<Instrument | null>(null);

  const [formData, setFormData] = useState<Partial<Instrument>>({});

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData({ condition: "Tốt", status: "CÓ SẴN", name: "", brand: "", model: "", serial: "", location: "", image: undefined });
    setIsFormModalOpen(true);
  };

  const handleEditClick = (item: Instrument) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsFormModalOpen(true);
    setActiveDropdown(null);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setFormData({ ...formData, image: url });
    }
  };

  const handleSave = () => {
    const dateStr = new Date().toLocaleDateString("vi-VN");
    if (editingItem) {
      setData(data.map((i) => (i.id === editingItem.id ? ({ ...i, ...formData, updatedAt: dateStr } as Instrument) : i)));
    } else {
      const newItem = {
        ...formData,
        id: `PB-${Math.floor(Math.random() * 9000) + 1000}`,
        updatedAt: dateStr,
      } as Instrument;
      setData([newItem, ...data]);
    }
    setIsFormModalOpen(false);
  };

  const handleDelete = () => {
    if (deletingItem) {
      setData(data.filter((i) => i.id !== deletingItem.id));
      setIsDeleteModalOpen(false);
      setDeletingItem(null);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if ((e.target as Element).closest(".dropdown-container")) return;
      setActiveDropdown(null);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  function renderCondition(condition: Condition) {
    if (condition === "Tốt") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>Tốt
        </span>
      );
    } else if (condition === "Trung bình") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5"></span>Trung bình
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mr-1.5"></span>Hư hỏng
      </span>
    );
  }

  function renderStatus(status: Status) {
    if (status === "CÓ SẴN") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 tracking-wide uppercase">
          CÓ SẴN
        </span>
      );
    } else if (status === "ĐANG SỬA CHỮA") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 tracking-wide uppercase">
          ĐANG SỬA CHỮA
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 tracking-wide uppercase">
        ĐANG LƯU KHO
      </span>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#f8fafc] overflow-y-auto h-screen text-slate-800 font-sans">
      <div className="p-3 md:p-5 flex flex-col h-full space-y-4 max-w-[1440px] mx-auto w-full">
        
        {/* SectionHeader */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản Lý Nhạc Cụ Piano</h1>
          </div>
          <div className="flex items-center gap-2">
            <button className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all">
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Làm mới</span>
            </button>
            <button onClick={handleAddClick} className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-indigo-500/20 transition-all hover:shadow-lg hover:shadow-indigo-500/30">
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Thêm Đàn Mới</span>
            </button>
          </div>
        </div>

        {/* KpiMetricsRow */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">TỔNG NHẠC CỤ</span>
              <div className="text-xl font-bold text-slate-900 mt-0.5 font-mono">{data.length}</div>
              <span className="text-[9px] text-emerald-600 font-medium flex items-center gap-0.5 mt-0.5">
                <span className="material-symbols-outlined text-[12px]">trending_up</span> +1 tuần này
              </span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">inventory_2</span>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">CÓ SẴN</span>
              <div className="text-xl font-bold text-emerald-600 mt-0.5 font-mono">{data.filter(i => i.status === "CÓ SẴN").length}</div>
              <span className="text-[9px] text-slate-400 font-medium mt-0.5 block">Sẵn sàng sử dụng</span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">ĐANG SỬA CHỮA</span>
              <div className="text-xl font-bold text-amber-600 mt-0.5 font-mono">{data.filter(i => i.status === "ĐANG SỬA CHỮA").length}</div>
              <span className="text-[9px] text-amber-600 font-medium mt-0.5 block">Tiến độ 60%</span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">handyman</span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">HƯ HỎNG</span>
              <div className="text-xl font-bold text-rose-600 mt-0.5 font-mono">{data.filter(i => i.condition === "Hư hỏng").length}</div>
              <span className="text-[9px] text-rose-500 font-medium mt-0.5 block">Chờ linh kiện</span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">warning</span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">ĐANG LƯU KHO</span>
              <div className="text-xl font-bold text-indigo-600 mt-0.5 font-mono">{data.filter(i => i.status === "ĐANG LƯU KHO").length}</div>
              <span className="text-[9px] text-indigo-600 font-medium mt-0.5 block">Lưu kho định kỳ</span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">warehouse</span>
            </div>
          </div>
        </div>

        {/* FilterSection Card */}
        <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-sm flex flex-col gap-3">
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                <span className="material-symbols-outlined text-[16px]">manage_search</span>
              </span>
              <input type="text" className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 rounded-lg placeholder-slate-400 font-mono transition-all" placeholder="Tìm theo tên đàn, model, số serial..." />
            </div>
            <button className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 font-semibold text-xs rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 whitespace-nowrap">
              <span className="material-symbols-outlined text-[14px]">filter_alt</span>
              <span>LỌC</span>
            </button>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">LOẠI ĐÀN</label>
              <div className="relative">
                <select className="w-full appearance-none border border-slate-200 bg-slate-50/70 hover:bg-white px-2 py-1 text-[11px] pr-6 rounded focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-700 cursor-pointer transition-colors">
                  <option>Tất cả Loại đàn</option>
                  <option>Grand Piano</option>
                  <option>Upright Piano</option>
                </select>
                <span className="material-symbols-outlined absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[14px]">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">THƯƠNG HIỆU</label>
              <div className="relative">
                <select className="w-full appearance-none border border-slate-200 bg-slate-50/70 hover:bg-white px-2 py-1 text-[11px] pr-6 rounded focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-700 cursor-pointer transition-colors">
                  <option>Tất cả Thương hiệu</option>
                  <option>Yamaha</option>
                  <option>Steinway & Sons</option>
                  <option>Kawai</option>
                </select>
                <span className="material-symbols-outlined absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[14px]">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">TÌNH TRẠNG</label>
              <div className="relative">
                <select className="w-full appearance-none border border-slate-200 bg-slate-50/70 hover:bg-white px-2 py-1 text-[11px] pr-6 rounded focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-700 cursor-pointer transition-colors">
                  <option>Tất cả Tình trạng</option>
                  <option>Tốt</option>
                  <option>Trung bình</option>
                  <option>Hư hỏng</option>
                </select>
                <span className="material-symbols-outlined absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[14px]">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">TRẠNG THÁI</label>
              <div className="relative">
                <select className="w-full appearance-none border border-slate-200 bg-slate-50/70 hover:bg-white px-2 py-1 text-[11px] pr-6 rounded focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-700 cursor-pointer transition-colors">
                  <option>Tất cả Trạng thái</option>
                  <option>Có sẵn</option>
                  <option>Đang sửa chữa</option>
                  <option>Đang lưu kho</option>
                </select>
                <span className="material-symbols-outlined absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[14px]">expand_more</span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">VỊ TRÍ KHO</label>
              <div className="relative">
                <select className="w-full appearance-none border border-slate-200 bg-slate-50/70 hover:bg-white px-2 py-1 text-[11px] pr-6 rounded focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-700 cursor-pointer transition-colors">
                  <option>Tất cả Vị trí kho</option>
                  <option>Kho A</option>
                  <option>Xưởng SC-01</option>
                  <option>Showroom</option>
                </select>
                <span className="material-symbols-outlined absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[14px]">expand_more</span>
              </div>
            </div>
          </div>
        </div>

        {/* Master Table */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden flex-1 flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[1000px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="w-10 p-2 text-center">
                    <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
                  </th>
                  <th className="p-2 text-center whitespace-nowrap">MÃ ĐÀN</th>
                  <th className="p-2 whitespace-nowrap">TÊN ĐÀN & THƯƠNG HIỆU</th>
                  <th className="p-2 whitespace-nowrap">MODEL</th>
                  <th className="p-2 whitespace-nowrap">SỐ SERIAL</th>
                  <th className="p-2 text-center whitespace-nowrap">TÌNH TRẠNG</th>
                  <th className="p-2 text-center whitespace-nowrap">TRẠNG THÁI</th>
                  <th className="p-2 whitespace-nowrap">VỊ TRÍ KHO</th>
                  <th className="p-2 text-center whitespace-nowrap">CẬP NHẬT</th>
                  <th className="p-2 text-center whitespace-nowrap">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs bg-white">
                {data.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="p-2 text-center">
                      <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
                    </td>
                    <td className="p-2 text-center font-mono">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-bold rounded text-[10px] border border-slate-200">{item.id}</span>
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-7 h-7 rounded-lg object-cover shadow-sm flex-shrink-0" />
                        ) : (
                          <div className="w-7 h-7 rounded-lg bg-slate-900 flex-shrink-0 flex items-center justify-center text-white shadow-sm">
                            <span className="material-symbols-outlined text-[14px]">piano</span>
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight text-[11px]">{item.name}</div>
                          <div className="text-[10px] text-slate-400 font-medium">{item.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-2 font-mono text-slate-600 font-medium text-[11px]">{item.model}</td>
                    <td className="p-2 font-mono font-semibold text-slate-800 text-[11px]">{item.serial}</td>
                    <td className="p-2 text-center">{renderCondition(item.condition)}</td>
                    <td className="p-2 text-center">{renderStatus(item.status)}</td>
                    <td className="p-2 font-mono whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        <span className="material-symbols-outlined text-[12px] text-indigo-500">location_on</span> {item.location}
                      </span>
                    </td>
                    <td className="p-2 text-center font-mono text-[10px] text-slate-500 whitespace-nowrap">{item.updatedAt}</td>
                    <td className="p-2 text-center dropdown-container relative">
                      <div className="flex items-center justify-center gap-1 text-slate-500">
                        <button onClick={() => { setViewingItem(item); setIsDetailModalOpen(true); }} className="p-1 rounded hover:bg-indigo-50 hover:text-indigo-600 transition-colors" title="Xem chi tiết">
                          <span className="material-symbols-outlined text-[16px]">visibility</span>
                        </button>
                        <button onClick={() => handleEditClick(item)} className="p-1 rounded hover:bg-indigo-50 hover:text-indigo-600 transition-colors" title="Chỉnh sửa">
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        <div className="relative">
                          <button onClick={() => setActiveDropdown(activeDropdown === item.id ? null : item.id)} className="p-1 rounded hover:bg-slate-100 hover:text-slate-800 transition-colors" title="Thêm">
                            <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                          </button>
                          {activeDropdown === item.id && (
                            <div className="absolute right-0 top-full mt-1 w-28 bg-white rounded-lg shadow-lg border border-slate-200/80 overflow-hidden z-20 py-1">
                              <button onClick={() => { setDeletingItem(item); setIsDeleteModalOpen(true); setActiveDropdown(null); }} className="w-full text-left px-3 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[14px]">delete</span>
                                Xóa đàn
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 border-t border-slate-100 bg-white mt-auto">
            <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Hiển thị <strong className="text-slate-700 font-semibold">1 - {data.length}</strong> trên tổng số <strong className="text-slate-700 font-semibold">{data.length}</strong> nhạc cụ</span>
            </div>
            
            <div className="flex items-center gap-1">
              <button className="w-6 h-6 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-[10px] transition-colors font-semibold">‹</button>
              <button className="w-6 h-6 rounded bg-indigo-600 text-white flex items-center justify-center text-[10px] font-semibold shadow-sm shadow-indigo-500/20">1</button>
              <button className="w-6 h-6 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-[10px] transition-colors font-semibold">2</button>
              <button className="w-6 h-6 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-[10px] transition-colors font-semibold">›</button>
            </div>
            
            <div className="flex items-center gap-2">
              <button className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1 font-semibold text-[11px] rounded shadow-sm transition-all flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">file_download</span>
                <span>Xuất CSV</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600">piano</span>
                {editingItem ? "Sửa Thông Tin Đàn" : "Thêm Đàn Mới"}
              </h3>
              <button onClick={() => setIsFormModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto custom-scroll">
              
              <div className="flex items-center gap-4 mb-2">
                <div className="w-20 h-20 rounded-xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 relative group">
                  {formData.image ? (
                    <>
                      <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center transition-all cursor-pointer">
                        <span className="material-symbols-outlined text-white text-[20px]">edit</span>
                        <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-slate-400 text-[24px]">add_a_photo</span>
                      <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                    </>
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-slate-700">Ảnh đại diện nhạc cụ</h4>
                  <p className="text-xs text-slate-500 mt-1">Hỗ trợ JPG, PNG, WEBP. Kích thước tối đa 5MB.</p>
                  {formData.image && (
                    <button onClick={() => setFormData({...formData, image: undefined})} className="text-[11px] font-semibold text-rose-500 mt-2 hover:text-rose-600 transition-colors">
                      Gỡ ảnh
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Thương hiệu</label>
                  <input type="text" value={formData.brand || ""} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" placeholder="VD: Yamaha" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tên Đàn</label>
                  <input type="text" value={formData.name || ""} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" placeholder="VD: YAMAHA U1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Model</label>
                  <input type="text" value={formData.model || ""} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" placeholder="VD: U1" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Số Serial</label>
                  <input type="text" value={formData.serial || ""} onChange={(e) => setFormData({ ...formData, serial: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" placeholder="VD: YU123456" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Vị trí kho</label>
                <input type="text" value={formData.location || ""} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" placeholder="VD: Kho A-01" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tình trạng</label>
                  <div className="relative">
                    <select value={formData.condition || "Tốt"} onChange={(e) => setFormData({ ...formData, condition: e.target.value as Condition })} className="w-full appearance-none px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none">
                      <option value="Tốt">Tốt</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Hư hỏng">Hư hỏng</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[18px]">expand_more</span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Trạng thái</label>
                  <div className="relative">
                    <select value={formData.status || "CÓ SẴN"} onChange={(e) => setFormData({ ...formData, status: e.target.value as Status })} className="w-full appearance-none px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none">
                      <option value="CÓ SẴN">CÓ SẴN</option>
                      <option value="ĐANG SỬA CHỮA">ĐANG SỬA CHỮA</option>
                      <option value="ĐANG LƯU KHO">ĐANG LƯU KHO</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[18px]">expand_more</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setIsFormModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">Hủy</button>
              <button onClick={handleSave} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-sm shadow-indigo-500/20">{editingItem ? "Lưu Thay Đổi" : "Tạo Mới"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {isDetailModalOpen && viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 relative">
              <button onClick={() => setIsDetailModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full p-1.5 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
              
              <div className="flex flex-col items-center mb-6 pt-2">
                {viewingItem.image ? (
                  <img src={viewingItem.image} alt={viewingItem.name} className="w-20 h-20 rounded-2xl object-cover shadow-lg mb-4" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-lg mb-4">
                    <span className="material-symbols-outlined text-[32px]">piano</span>
                  </div>
                )}
                <h2 className="text-xl font-bold text-slate-900">{viewingItem.name}</h2>
                <p className="text-sm text-slate-500 font-medium">{viewingItem.brand} • {viewingItem.model}</p>
                <div className="mt-3">
                  <span className="inline-block px-3 py-1 rounded-md bg-indigo-50 text-indigo-700 font-bold text-xs font-mono border border-indigo-100 tracking-wider">
                    {viewingItem.id}
                  </span>
                </div>
              </div>

              <div className="space-y-3 bg-slate-50 rounded-xl p-5 border border-slate-100 text-sm">
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500 font-semibold">Số Serial</span>
                  <span className="font-mono font-bold text-slate-800">{viewingItem.serial}</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500 font-semibold">Tình trạng</span>
                  {renderCondition(viewingItem.condition)}
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500 font-semibold">Trạng thái</span>
                  {renderStatus(viewingItem.status)}
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500 font-semibold">Vị trí lưu kho</span>
                  <span className="font-mono font-semibold text-slate-800 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-indigo-500">location_on</span>
                    {viewingItem.location}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-slate-200/60 pt-3 mt-1">
                  <span className="text-slate-500 font-semibold">Cập nhật cuối</span>
                  <span className="text-slate-600 font-medium">{viewingItem.updatedAt}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-4 text-rose-600 border border-rose-100">
              <span className="material-symbols-outlined text-[32px]">warning</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Xóa {deletingItem.id}?</h3>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">Bạn có chắc chắn muốn xóa đàn <b className="text-slate-700">{deletingItem.name}</b> khỏi hệ thống? Hành động này không thể hoàn tác.</p>
            <div className="flex gap-3">
              <button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                Hủy bỏ
              </button>
              <button onClick={handleDelete} className="flex-1 py-2.5 text-sm font-semibold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-colors shadow-sm">
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
