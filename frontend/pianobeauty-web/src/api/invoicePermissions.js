import { getCurrentUser } from './authService';

export const canReadInvoices = () => (getCurrentUser()?.permissions || []).includes('invoice.read');
export const canManageInvoices = () => (getCurrentUser()?.permissions || []).includes('invoice.manage');
