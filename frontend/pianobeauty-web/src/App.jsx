import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login/login";
import PersonnelManagement from "./pages/admin/PersonnelManagement";
import Dashboard from "./pages/admin/Dashboard";
import ForgotPassword from "./pages/login/ForgotPassword";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/personnel-management" element={<PersonnelManagement/>} />
        <Route path="/admin-dashboard" element={<Dashboard/>} />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}