import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import repairService from "../../api/repairService";
import instrumentService from "../../api/instrumentService";
import userService from "../../api/userService";
import { instrumentTypeService, instrumentModelService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import "./RepairManagement.css";

export default function RepairOrderCreate() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [instruments, setInstruments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [instrumentSearch, setInstrumentSearch] = useState("");

  const [formData, setFormData] = useState({
    instrumentId: "",
    technicianId: "",
    notes: ""
  });

  useEffect(() => {
    const fetchData = async () => {
      setLoadingData(true);
      try {
        const [instRes, userRes, typesRes, modelsRes] = await Promise.all([
          instrumentService.getEveryItem(),
          userService.getEveryUser(),
          instrumentTypeService.getAll({ page: 1, pageSize: 1000 }),
          instrumentModelService.getAll({ page: 1, pageSize: 1000 })
        ]);
        
        const types = typesRes.items || typesRes;
        const models = modelsRes.items || modelsRes;

        const formattedInstruments = instRes.map(inst => {
          const type = types.find(t => t.instrumentTypeId === inst.instrumentTypeId);
          const model = models.find(m => m.modelId === inst.modelId);
          
          const typeName = type ? type.typeName : 'Không rõ loại';
          const modelName = model ? model.modelName : 'Không rõ model';
          const serialNumber = inst.serialNumber || 'Không có serial';
          
          return {
            ...inst,
            formattedName: `${typeName} - ${modelName} - ${serialNumber}`
          };
        });

        const usedConditions = ['used', 'old', 'cũ', 'đàn cũ'];
        const usedInstruments = formattedInstruments.filter(inst => {
          const cond = String(inst.condition || '').trim().toLowerCase();
          return usedConditions.includes(cond);
        });

        setInstruments(usedInstruments);
        
        // Filter technicians by roleId === 5 (Repair Technician)
        setTechnicians(userRes.items.filter(u => u.roleId === 5));
      } catch (err) {
        setError(apiErrorMessage(err, "Không thể tải dữ liệu."));
      } finally {
        setLoadingData(false);
      }
    };
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.instrumentId) return setError("Vui lòng chọn nhạc cụ.");
    if (!formData.technicianId) return setError("Vui lòng chọn kỹ thuật viên.");

    setLoading(true);
    setError("");
    try {
      await repairService.createOrder({
        instrumentId: Number(formData.instrumentId),
        technicianId: Number(formData.technicianId),
        notes: formData.notes
      });
      navigate("/repair");
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tạo đơn kiểm định/sửa chữa."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="repair-container">
          <button className="repair-back-button" onClick={() => navigate("/repair")}>
            <ArrowLeft size={17} /> Quay lại quản lý sửa chữa
          </button>
          
          <div className="repair-detail-header" style={{ marginTop: 16 }}>
            <div>
              <span>TẠO MỚI</span>
              <h1 style={{ fontSize: 24 }}>Đơn Kiểm Định / Sửa Chữa</h1>
            </div>
            <button className="repair-btn-primary" onClick={handleSubmit} disabled={loading}>
              <Save size={18} /> {loading ? "Đang lưu..." : "Lưu Đơn"}
            </button>
          </div>

          {error && <div className="repair-linked-error" style={{marginBottom: 16}}>{error}</div>}

          {loadingData ? (
            <div className="repair-detail-state">Đang tải dữ liệu...</div>
          ) : (
            <form className="repair-detail-card" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '24px' }}>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontWeight: 'bold' }}>Nhạc cụ cần kiểm định/sửa chữa <span style={{color: 'red'}}>*</span></label>
                <small style={{ color: '#666', marginTop: '-4px' }}>Format: TypeName - ModelName - SerialNumber</small>
                
                <input 
                  type="text"
                  list="instrument-list"
                  placeholder="Nhập TypeName, ModelName hoặc Serial..."
                  style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '14px' }}
                  value={instrumentSearch}
                  onChange={(e) => {
                    setInstrumentSearch(e.target.value);
                    const selected = instruments.find(i => i.formattedName === e.target.value);
                    setFormData({...formData, instrumentId: selected ? selected.instrumentId : ""});
                  }}
                />
                <datalist id="instrument-list">
                  {instruments.map(inst => (
                    <option key={inst.instrumentId} value={inst.formattedName} />
                  ))}
                </datalist>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontWeight: 'bold' }}>Giao cho Kỹ thuật viên <span style={{color: 'red'}}>*</span></label>
                <select 
                  style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '14px' }}
                  value={formData.technicianId}
                  onChange={(e) => setFormData({...formData, technicianId: e.target.value})}
                >
                  <option value="">-- Chọn kỹ thuật viên --</option>
                  {technicians.map(tech => (
                    <option key={tech.userId} value={tech.userId}>
                      {tech.username} {tech.fullName ? `- ${tech.fullName}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontWeight: 'bold' }}>Ghi chú / Yêu cầu kiểm định</label>
                <textarea 
                  style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '14px', resize: 'vertical' }}
                  rows="4" 
                  placeholder="Ví dụ: Kiểm tra tình trạng phím đàn, âm thanh..."
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                />
              </div>

            </form>
          )}
        </div>
      </main>
    </div>
  );
}
