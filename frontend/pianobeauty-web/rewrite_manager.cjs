const fs = require('fs');
const file = 'src/pages/admin/RepairDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Update STATUS_LABELS
content = content.replace(/const STATUS_LABELS = \{[\s\S]*?\};/, 
`const STATUS_LABELS = {
  PENDING: "Chờ kiểm định",
  INSPECTING: "Đang kiểm định",
  PENDING_REVIEW: "Chờ xem xét",
  REJECTED: "Từ chối",
  APPROVED: "Đã duyệt (Chờ LK)",
  IN_PROGRESS: "Đang sửa chữa",
  PENDING_QA: "Chờ QC",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy"
};`);

// 2. Add imports for icons
if (!content.includes('CheckCircle')) {
  content = content.replace(/import {([^}]+)} from "lucide-react";/, 'import { $1, CheckCircle, XCircle } from "lucide-react";');
}

// 3. Add states and functions inside RepairDetail component
const injection = `
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const handleManagerAction = async (newStatus, customDeadline = null) => {
    setActionSubmitting(true);
    try {
      const payload = {
        technicianId: order.technicianId,
        status: newStatus,
        notes: order.notes
      };
      if (customDeadline) {
        payload.completionDate = customDeadline;
      }
      
      if (newStatus === "COMPLETED") {
        await repairService.completeOrder(order.repairOrderId, {
            completionDate: new Date().toISOString(),
            notes: order.notes
        });
      } else {
        await repairService.updateOrder(order.repairOrderId, payload);
      }
      
      const [updatedOrder] = await Promise.all([
        repairService.getOrderById(id),
      ]);
      setOrder(updatedOrder);
      setShowApproveModal(false);
      alert("Cập nhật thành công!");
    } catch (err) {
      alert("Có lỗi xảy ra: " + err.message);
    } finally {
      setActionSubmitting(false);
    }
  };
`;
content = content.replace(/const \[partsByDetail, setPartsByDetail\] = useState\(\{\}\);\n/, `const [partsByDetail, setPartsByDetail] = useState({});\n${injection}`);

// 4. Inject manager action buttons into the hero section
const managerActionsUI = `
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  {order.status === "PENDING_REVIEW" && (
                    <>
                      <button disabled={actionSubmitting} onClick={() => setShowApproveModal(true)} style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}><CheckCircle size={16}/> Duyệt báo cáo</button>
                      <button disabled={actionSubmitting} onClick={() => { if(window.confirm('Từ chối báo cáo này?')) handleManagerAction("REJECTED") }} style={{ padding: '8px 16px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}><XCircle size={16}/> Từ chối</button>
                    </>
                  )}
                  {order.status === "PENDING_QA" && (
                    <>
                      <button disabled={actionSubmitting} onClick={() => handleManagerAction("COMPLETED")} style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}><CheckCircle size={16}/> Duyệt chất lượng (Hoàn thành)</button>
                      <button disabled={actionSubmitting} onClick={() => handleManagerAction("IN_PROGRESS")} style={{ padding: '8px 16px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}><XCircle size={16}/> Yêu cầu sửa lại</button>
                    </>
                  )}
                </div>
`;
// Insert right after the status badge
content = content.replace(/<\/span>\n\s*<\/section>/, `</span>\n${managerActionsUI}\n              </section>`);

// 5. Inject the Approve Modal
const modalUI = `
            {showApproveModal && (
              <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
                <div style={{ background: '#fff', padding: '24px', borderRadius: '8px', width: '400px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}>
                  <h3 style={{ margin: '0 0 16px 0' }}>Duyệt báo cáo & Đặt Deadline</h3>
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>Hạn chót hoàn thành (Deadline)</label>
                    <input 
                      type="date" 
                      value={deadline}
                      onChange={e => setDeadline(e.target.value)}
                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} 
                    />
                  </div>
                  <p style={{ fontSize: '13px', color: '#666', marginBottom: '20px' }}>Lưu ý: Sau khi duyệt, số lượng tồn kho của các linh kiện trong báo cáo sẽ tự động bị trừ.</p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button disabled={actionSubmitting} onClick={() => setShowApproveModal(false)} style={{ padding: '8px 16px', border: '1px solid #ccc', background: '#fff', borderRadius: '4px', cursor: 'pointer' }}>Hủy</button>
                    <button disabled={actionSubmitting || !deadline} onClick={() => handleManagerAction("APPROVED", new Date(deadline).toISOString())} style={{ padding: '8px 16px', border: 'none', background: '#10b981', color: '#fff', borderRadius: '4px', cursor: 'pointer' }}>Xác nhận Duyệt</button>
                  </div>
                </div>
              </div>
            )}
`;
// Insert at the end before </div></main>
content = content.replace(/<\/div>\n\s*<\/main>/, `${modalUI}\n        </div>\n      </main>`);

fs.writeFileSync(file, content, 'utf8');
console.log('Done rewriting manager UI');

