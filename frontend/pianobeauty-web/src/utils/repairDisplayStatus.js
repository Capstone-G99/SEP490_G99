export const REWORK_REQUEST_MARKER = '[Yêu cầu sửa lại]:';

export const hasReworkRequest = (order) => order?.notes?.includes(REWORK_REQUEST_MARKER) === true;

export function getRepairDisplayStatus(order) {
  const { status, latestRepairType } = order;
  if (status === 'INSPECTING' && hasReworkRequest(order)) {
    return 'REWORK_REQUESTED';
  }
  if (
    (status === 'APPROVED' && latestRepairType === 'REPAIRABLE') ||
    (status === 'PENDING_REVIEW' && latestRepairType === 'Báo cáo kiểm định')
  ) {
    return 'REPORT_SUBMITTED';
  }
  return status;
}
