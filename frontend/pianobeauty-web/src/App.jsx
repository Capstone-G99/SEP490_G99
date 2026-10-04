import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login/login";
import PersonnelManagement from "./pages/admin/PersonnelManagement";
import Dashboard from "./pages/admin/Dashboard";
import ForgotPassword from "./pages/login/ForgotPassword";
import WarehouseLocation from "./pages/admin/WarehouseLocation";
import InstrumentManagement from "./pages/admin/InstrumentManagement";
import MasterData from "./pages/admin/MasterData";
import SupplierBatchManagement from "./pages/admin/SupplierBatchManagement";
import InventoryTaskAssignment from "./pages/manager/InventoryTaskAssignment";
import InventoryStocktake from "./pages/staff/InventoryStocktake";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/personnel-management" element={<PersonnelManagement/>} />
        <Route path="/admin-dashboard" element={<Dashboard/>} />
        <Route path="/warehouse-location" element={<WarehouseLocation/>} />
        <Route path="/instrument-management" element={<InstrumentManagement/>} />
        <Route path="/master-data" element={<MasterData/>} />
        <Route path="/supplier-batch-management" element={<SupplierBatchManagement/>} />
        <Route path="/manager/inventory-task-assignment" element={<InventoryTaskAssignment/>} />
        <Route path="/staff/inventory-stocktake" element={<InventoryStocktake/>} />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}