export function getRepairRequestNotes(notes) {
  if (!notes) {
    return '';
  }
  const cleaned = String(notes)
    .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:[\s\S]*?-->|$)/gi, '')
    .replace(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/gi, '')
    .trim();
  const systemMarker = cleaned.search(
    /\[(?:KẾT LUẬN KIỂM ĐỊNH|Owner từ chối|Owner đã duyệt|Lý do hủy đơn|Hủy khi|Hủy đơn|Yêu cầu sửa lại)/i,
  );
  return (systemMarker >= 0 ? cleaned.slice(0, systemMarker) : cleaned).trim();
}
