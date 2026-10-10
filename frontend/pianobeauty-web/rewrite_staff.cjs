const fs = require('fs');
const file = 'src/pages/staff/RepairTaskStaff.jsx';
let content = fs.readFileSync(file, 'utf8');

// Replace badges
content = content.replace(/const getStatusBadge = \(status\) => \{[\s\S]*?default: return <span>\{status\}<\/span>;\n\s*\}/, 
`const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef3c7', color: '#d97706' }}>Chờ kiểm định</span>;
      case "INSPECTING": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#e0e7ff', color: '#4f46e5' }}>Đang kiểm định</span>;
      case "PENDING_REVIEW": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef08a', color: '#854d0e' }}>Chờ xem xét</span>;
      case "REJECTED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fecaca', color: '#b91c1c' }}>Từ chối</span>;
      case "APPROVED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#bbf7d0', color: '#166534' }}>Đã duyệt (Chờ LK)</span>;
      case "IN_PROGRESS": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#dbeafe', color: '#2563eb' }}>Đang sửa</span>;
      case "PENDING_QA": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef08a', color: '#a16207' }}>Chờ QC</span>;
      case "COMPLETED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#d1fae5', color: '#059669' }}>Hoàn thành</span>;
      case "CANCELLED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fee2e2', color: '#dc2626' }}>Đã hủy</span>;
      default: return <span>{status}</span>;
    }
  }`);

// In submitReport, change completeOrder to updateOrder
content = content.replace(/await repairService\.completeOrder\(selectedTaskId, \{[\s\S]*?notes: details\.notes\n\s*\}\);/, 
`await repairService.updateOrder(selectedTaskId, {
        technicianId: details.technicianId,
        status: "PENDING_REVIEW",
        notes: details.notes
      });`);

content = content.replace(/await repairService\.createPart\(\{\n\s*repairDetailId: detail\.repairDetailId,\n\s*partName: p\.partName,\n\s*quantity: Number\(p\.quantity\),\n\s*unitCost: Number\(p\.unitCost\) \|\| 0,\n\s*\}\);/,
`await repairService.createPart({
          repairDetailId: detail.repairDetailId,
          sparePartId: p.sparePartId,
          partName: p.partName,
          quantity: Number(p.quantity),
          unitCost: Number(p.unitCost) || 0,
        });`);

const newButtons = `{details.status === "PENDING" && (
                      <button 
                        onClick={() => handleUpdateStatus("INSPECTING")}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Search size={16} /> Bắt đầu kiểm định
                      </button>
                    )}
                    {details.status === "INSPECTING" && (
                      <button 
                        onClick={() => setShowReportModal(true)}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={16} /> Tạo báo cáo kiểm định
                      </button>
                    )}
                    {details.status === "APPROVED" && (
                      <button 
                        onClick={() => handleUpdateStatus("IN_PROGRESS")}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <CheckCircle2 size={16} /> Đã nhận linh kiện & Bắt đầu sửa
                      </button>
                    )}
                    {details.status === "IN_PROGRESS" && (
                      <button 
                        onClick={() => {
                          if (window.confirm('Bạn có chắc chắn muốn gửi báo cáo chất lượng lên Manager?')) {
                            handleUpdateStatus("PENDING_QA");
                          }
                        }}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={16} /> Gửi báo cáo QC
                      </button>
                    )}`;

content = content.replace(/\{details\.status === "PENDING" && \([\s\S]*?Kiểm định\/sửa chữa\n\s*<\/button>\n\s*\)\}\n\s*\{details\.status === "IN_PROGRESS" && \([\s\S]*?Tạo báo cáo kiểm định\n\s*<\/button>\n\s*\)\}/i, newButtons);
content = content.replace(/\{details\.status === "PENDING" && \([\s\S]*?kiá»ƒm Ä‘á»‹nh\/sá»­a chá»¯a\n\s*<\/button>\n\s*\)\}\n\s*\{details\.status === "IN_PROGRESS" && \([\s\S]*?TÃ¡o bÃ¡o cÃ¡o kiá»ƒm Ä‘á»‹nh\n\s*<\/button>\n\s*\)\}/i, newButtons);
content = content.replace(/\{details\.status === "PENDING" && \([\s\S]*?<\/button>\n\s*\)\}\n\s*\{details\.status === "IN_PROGRESS" && \([\s\S]*?<\/button>\n\s*\)\}/, newButtons);

// Inject logic to show spare parts storage location
// Wait, we need to show the list of spare parts for APPROVED
// Let's find "Hạng mục công việc" and add it there
const partsListUI = `
                  {details.status === "APPROVED" && (
                    <div style={{ background: '#ecfdf5', padding: '16px', borderRadius: '6px', border: '1px solid #10b981', marginBottom: '24px' }}>
                      <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#047857' }}>Đơn báo cáo đã được duyệt</h3>
                      <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#065f46' }}>Vui lòng tới Kho chung để nhận các linh kiện sau trước khi bấm "Đã nhận linh kiện":</p>
                      <ul style={{ margin: 0, paddingLeft: '20px', color: '#047857', fontSize: '14px' }}>
                        {details.details?.map(d => d.repairType === 'Báo cáo kiểm định' ? null : null)}
                        {/* We don't have parts list directly easily, wait, details.details hasn't parts directly. Let's just instruct them */}
                        {details.details?.flatMap(d => d.repairParts || []).map((p, i) => (
                           <li key={i}>{p.partName} - Số lượng: {p.quantity}</li>
                        ))}
                      </ul>
                      {(details.details?.flatMap(d => d.repairParts || []).length === 0) && <p style={{fontStyle:'italic', fontSize:'13px', margin:0}}>Không có linh kiện nào.</p>}
                    </div>
                  )}
                  <h3 style={{ fontSize: '18px', borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '16px' }}>Hạng mục công việc</h3>
`;

content = content.replace(/<h3 style=\{\{ fontSize: '18px', borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '16px' \}\}>Háº¡ng má»¥c cÃ´ng viá»‡c<\/h3>/, partsListUI);
content = content.replace(/<h3 style=\{\{ fontSize: '18px', borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '16px' \}\}>Hạng mục công việc<\/h3>/, partsListUI);


fs.writeFileSync(file, content, 'utf8');
console.log('Done rewriting staff UI');

