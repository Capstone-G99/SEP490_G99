function cleanHandoverNotes(handover) {
  return String(handover?.notes || '')
    .replace(/\[\s*CANCELLED_BY_USER_ID\s*:\s*\d+\s*\]/gi, '')
    .trim();
}

export function getHandoverCancellationReason(handover) {
  return cleanHandoverNotes(handover)
    .match(/(?:^|[\r\n])[ \t]*Lý do hủy:[ \t]*([\s\S]*)/i)?.[1]?.trim() || '';
}

export function getHandoverSaleNotes(handover) {
  return cleanHandoverNotes(handover)
    .replace(/(?:^|[\r\n])[ \t]*Lý do hủy:[\s\S]*/i, '')
    .trim();
}
