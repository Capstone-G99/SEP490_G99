import axiosClient from './axiosClient';
import { formatCalendarDate, formatDateTime } from '../utils/dateUtils';

export const businessGet = async (path, params, config = {}) =>
  (await axiosClient.get(`/api/v1/${path}`, { ...config, params })).data;
export const businessPost = async (path, data = {}) =>
  (await axiosClient.post(`/api/v1/${path}`, data)).data;
export const businessPut = async (path, data) =>
  (await axiosClient.put(`/api/v1/${path}`, data)).data;
export const businessError = (error) => {
  const data = error.response?.data;
  return typeof data === 'string'
    ? data
    : data?.error?.message ||
        data?.message ||
        data?.title ||
        error.message ||
        'Không thể xử lý yêu cầu.';
};
export const money = (value) =>
  value == null ? 'Chưa cấu hình' : `${Number(value).toLocaleString('vi-VN')} ₫`;
export const channelLabel = (value) =>
  ({
    Wholesale: 'Bán sỉ',
    Retail: 'Bán lẻ',
    Unallocated: 'Chưa phân bổ',
    Unclassified: 'Chưa phân loại',
  })[value] || value;
export const conditionLabel = (value) =>
  ({ New: 'Mới', Used: 'Cũ', Repaired: 'Đã sửa chữa', Unrepairable: 'Không thể sửa chữa' })[
    value
  ] || value;
export const inventoryStatusLabel = (value) =>
  ({
    Available: 'Có sẵn',
    Reserved: 'Chờ xuất',
    Dispatching: 'Đang xuất',
    'Out-for-repair': 'Chờ sửa chữa',
    'Under-repair': 'Đang sửa chữa',
    PendingStorage: 'Chờ Staff cất hàng',
    PendingDisposal: 'Chờ thanh lý',
    PendingInspection: 'Chờ kiểm định',
    Repaired: 'Đã sửa chữa',
    Lost: 'Mất',
    Sold: 'Đã bán',
    Scrapped: 'Đã thanh lý',
  })[value] || value;
export const businessDate = (value, withTime = false) => {
  if (!value) {
    return '—';
  }
  const text = String(value);
  const timestamp = /Z$|[+-]\d{2}:\d{2}$/.test(text) || text.length === 10 ? text : `${text}Z`;
  return withTime ? formatDateTime(timestamp) : formatCalendarDate(timestamp);
};
export const roleLabel = (value) =>
  ({
    ADMIN: 'Quản trị viên',
    BUSINESS_OWNER: 'Owner',
    WAREHOUSE_STAFF: 'Nhân viên kho',
    STAFF: 'Nhân viên',
    REPAIR_TECHNICIAN: 'Kỹ thuật viên sửa chữa',
    ACCOUNTANT: 'Kế toán',
  })[value] || value;
