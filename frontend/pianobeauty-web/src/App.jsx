import { BrowserRouter, Routes, Route, Navigate, Outlet, useSearchParams } from 'react-router-dom';
import Login from './pages/login/login';
import ErrorBoundary from './components/ErrorBoundary';
import PersonnelManagement from './pages/admin/PersonnelManagement';
import Dashboard from './pages/admin/Dashboard';
import ForgotPassword from './pages/login/ForgotPassword';
import ResetPassword from './pages/login/ResetPassword';
import VerifyOTP from './pages/login/VerifyOTP';
import WarehouseLocation from './pages/admin/WarehouseLocation';
import WarehouseManagement from './pages/admin/WarehouseManagement';
import InstrumentManagement from './pages/admin/InstrumentManagement';
import MasterData from './pages/admin/MasterData';
import SupplierManagement from './pages/admin/SupplierManagement';
import SupplierBatchManagement, {
  PurchaseOrderCreate,
} from './pages/admin/SupplierBatchManagement';
import PurchaseOrderDetail from './pages/admin/PurchaseOrderDetail';
import ReceivingRecordDetail from './pages/admin/ReceivingRecordDetail';
import RepairManagement from './pages/admin/RepairManagement';
import RepairDetail from './pages/admin/RepairDetail';
import RepairOrderCreate from './pages/admin/RepairOrderCreate';
import ReportManagement from './pages/admin/ReportManagement';
import OutboundOrderManagement from './pages/admin/OutboundOrderManagement';
import OutboundOrderCreate from './pages/admin/OutboundOrderCreate';
import OutboundOrderDetail from './pages/admin/OutboundOrderDetail';
import RepairTaskStaff from './pages/staff/RepairTaskStaff';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import ProfileManagement from './pages/ProfileManagement';
import PasswordResetRequests from './pages/admin/PasswordResetRequests';
import GlobalModal from './components/common/GlobalModal';
import { hasSession, getCurrentUser } from './api/authService';

import InventoryTaskAssignment from './pages/manager/InventoryTaskAssignment';
import InventoryTaskStaff from './pages/staff/InventoryTaskStaff';
import WarehouseTransferTasks from './pages/staff/WarehouseTransferTasks';
import InventoryGroups from './pages/business/InventoryGroups';
import Accounting from './pages/business/Accounting';
import DispatchOrders from './pages/business/DispatchOrders';
import AfterSales from './pages/business/AfterSales';
import ReturnStorage from './pages/staff/ReturnStorage';
import SparePartManagement from './pages/admin/SparePartManagement';
import AccessoryManagement from './pages/admin/AccessoryManagement';
import PermissionManagement from './pages/admin/PermissionManagement';
import PermissionGroupManagement from './pages/admin/PermissionGroupManagement';

function RequireAuth() {
  return hasSession() ? (
    <Outlet />
  ) : (
    <Navigate
      to="/login"
      replace
    />
  );
}

function AfterSalesEntry({ mode }) {
  const [params] = useSearchParams();
  const user = getCurrentUser();
  const role = String(user?.role || user?.roleCode || '')
    .trim()
    .toUpperCase();
  if (['SALE_STAFF', 'SALE'].includes(role)) {
    const orderId = params.get('orderId');
    return (
      <Navigate
        to={`/outbound-orders?tab=dispatch${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''}`}
        replace
      />
    );
  }
  if (['WAREHOUSE_STAFF', 'STAFF'].includes(role)) {
    const query = params.toString();
    return (
      <Navigate
        to={`/staff/return-storage${query ? `?${query}` : ''}`}
        replace
      />
    );
  }
  return <AfterSales mode={mode} />;
}

function DispatchOrdersRedirect() {
  const [params] = useSearchParams();
  const searchStr = params.toString();
  const orderId = params.get('orderId');
  const target = orderId
    ? `/outbound-orders?tab=dispatch&orderId=${orderId}`
    : searchStr
      ? `/outbound-orders?tab=dispatch&${searchStr}`
      : '/outbound-orders?tab=dispatch';
  return (
    <Navigate
      to={target}
      replace
    />
  );
}

function WarehouseLocationRedirect() {
  const [params] = useSearchParams();
  const searchStr = params.toString();
  const target = searchStr
    ? `/warehouse-management/locations?${searchStr}`
    : '/warehouse-management/locations';
  return (
    <Navigate
      to={target}
      replace
    />
  );
}

function SupplierBatchLegacyRedirect() {
  const [params] = useSearchParams();
  if (params.get('tab') === 'receivings') {
    params.set('tab', 'receiving');
  }
  const query = params.toString();
  return (
    <Navigate
      to={`/supplier-batch-management${query ? `?${query}` : '?tab=contracts'}`}
      replace
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <GlobalModal />
      <Routes>
        <Route
          path="/login"
          element={<Login />}
        />
        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />
        <Route
          path="/verify-otp"
          element={<VerifyOTP />}
        />
        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />
        <Route element={<RequireAuth />}>
          <Route
            path="/personnel-management"
            element={<PersonnelManagement />}
          />
          <Route
            path="/user-management"
            element={
              <Navigate
                to="/personnel-management"
                replace
              />
            }
          />
          <Route
            path="/password-reset-requests"
            element={<PasswordResetRequests />}
          />
          <Route
            path="/role-permissions"
            element={<PermissionManagement />}
          />
          <Route
            path="/permission-groups"
            element={<PermissionGroupManagement />}
          />
          <Route
            path="/admin-dashboard"
            element={<Dashboard />}
          />
          <Route
            path="/owner/dashboard"
            element={<Dashboard />}
          />
          <Route
            path="/warehouse-location"
            element={<WarehouseLocationRedirect />}
          />
          <Route
            path="/warehouse-management"
            element={
              <Navigate
                to="/warehouse-management/instruments"
                replace
              />
            }
          />
          <Route
            path="/warehouse-management/instruments"
            element={<InstrumentManagement />}
          />
          <Route
            path="/warehouse-management/accessories"
            element={<AccessoryManagement />}
          />
          <Route
            path="/warehouse-management/parts"
            element={<SparePartManagement />}
          />
          <Route
            path="/warehouse-management/locations"
            element={<WarehouseLocation />}
          />
          <Route
            path="/accessories"
            element={
              <Navigate
                to="/warehouse-management/accessories"
                replace
              />
            }
          />
          <Route
            path="/master-data"
            element={<MasterData />}
          />
          <Route
            path="/supplier-batch-management"
            element={<SupplierBatchManagement />}
          />
          <Route
            path="/admin/supplier-batches"
            element={<SupplierBatchLegacyRedirect />}
          />
          <Route
            path="/supplier-management"
            element={<SupplierManagement />}
          />
          <Route
            path="/suppliers"
            element={<SupplierManagement />}
          />
          <Route
            path="/supplier-batch-management/create"
            element={<PurchaseOrderCreate />}
          />
          <Route
            path="/supplier-batch-management/orders/:batchId"
            element={<PurchaseOrderDetail />}
          />
          <Route
            path="/supplier-batch-management/receiving/:receivingRecordId"
            element={
              <ErrorBoundary>
                <ReceivingRecordDetail />
              </ErrorBoundary>
            }
          />
          <Route
            path="/warehouse-management/instruments/individual"
            element={<InstrumentManagement />}
          />
          <Route
            path="/warehouse-management/parts/catalog"
            element={<SparePartManagement />}
          />
          <Route
            path="/accounting"
            element={<Accounting />}
          />
          <Route
            path="/employee-salaries"
            element={
              <Navigate
                to="/personnel-management"
                replace
              />
            }
          />
          <Route
            path="/customer-returns"
            element={<AfterSalesEntry mode="returns" />}
          />
          <Route
            path="/after-sales"
            element={<AfterSalesEntry mode="service" />}
          />
          <Route
            path="/staff/return-storage"
            element={<ReturnStorage />}
          />
          <Route
            path="/repair-materials"
            element={
              <Navigate
                to="/repair"
                replace
              />
            }
          />
          <Route
            path="/instrument-assessments"
            element={
              <Navigate
                to="/repair"
                replace
              />
            }
          />
          <Route
            path="/repair"
            element={<RepairManagement />}
          />
          <Route
            path="/repair/create"
            element={<RepairOrderCreate />}
          />
          <Route
            path="/repair/:repairOrderId"
            element={<RepairDetail />}
          />
          <Route
            path="/report"
            element={<ReportManagement />}
          />
          <Route
            path="/outbound-orders"
            element={<OutboundOrderManagement />}
          />
          <Route
            path="/dispatch-orders"
            element={<DispatchOrdersRedirect />}
          />
          <Route
            path="/outbound-orders/create"
            element={<OutboundOrderCreate />}
          />
          <Route
            path="/outbound-orders/:orderId"
            element={<OutboundOrderDetail />}
          />
          <Route
            path="/manager-dashboard"
            element={<ManagerDashboard />}
          />
          <Route
            path="/inventory-audit"
            element={
              <Navigate
                to="/manager/inventory-task-assignment"
                replace
              />
            }
          />
          <Route
            path="/inventory-audit/assignment"
            element={<InventoryTaskAssignment />}
          />
          <Route
            path="/inventory-audit/stocktake"
            element={<InventoryTaskStaff />}
          />
          <Route
            path="/manager/inventory-task-assignment"
            element={<InventoryTaskAssignment />}
          />
          <Route
            path="/staff/inventory-stocktake"
            element={<InventoryTaskStaff />}
          />
          <Route
            path="/staff/repair-tasks"
            element={<RepairTaskStaff />}
          />
          <Route
            path="/staff/transfer-tasks"
            element={<WarehouseTransferTasks />}
          />
          <Route
            path="/dashboard"
            element={<InventoryTaskStaff />}
          />
          <Route
            path="/profile-management"
            element={<ProfileManagement />}
          />
        </Route>
        <Route
          path="/"
          element={
            <Navigate
              to="/login"
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
