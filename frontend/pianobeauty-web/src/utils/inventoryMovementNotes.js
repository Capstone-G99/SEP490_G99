export function formatInventoryMovementNote(transactionType, note) {
  // The generated IDs remain in the source record for traceability.
  if (!String(note || '').startsWith('Đối chiếu vị trí theo nhiệm vụ ')) return note;
  switch (String(transactionType || '').toUpperCase()) {
    case 'AUDITLOCATIONCORRECTION':
      return 'Cập nhật vị trí thực tế sau kiểm kê.';
    case 'AUDITLOCATIONUNCONFIRMED':
      return 'Chưa tìm thấy đàn sau đối chiếu kiểm kê.';
    default:
      return note;
  }
}
