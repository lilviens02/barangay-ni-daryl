import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Homepage from "./pages/Homepage.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Changepassword from "./pages/Changepassword.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import MessagesPage from "./pages/MessagesPage.jsx";
import CertificatePage from "./pages/CertificatePage.jsx";

import ResidentLayout from "./pages/resident/ResidentLayout.jsx";
import ResidentDashboard from "./pages/resident/ResidentDashboard.jsx";
import MyProfile from "./pages/resident/MyProfile.jsx";
import MyRequests from "./pages/resident/MyRequests.jsx";
import SubmitRequest from "./pages/resident/SubmitRequest.jsx";
import Feedback from "./pages/resident/Feedback.jsx";
import ResidentSettings from "./pages/resident/ResidentSettings.jsx";

import StaffLayout from "./pages/staff/StaffLayout.jsx";
import StaffDashboard from "./pages/staff/StaffDashboard.jsx";
import ResidentApproval from "./pages/staff/ResidentApproval.jsx";
import Residents from "./pages/staff/Residents.jsx";
import Analytics from "./pages/staff/Analytics.jsx";

import AdminLayout from "./pages/admin/AdminLayout.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import UserManagement from "./pages/admin/UserManagement.jsx";
import TransactionHistory from "./pages/admin/TransactionHistory.jsx";
import Announcements from "./pages/admin/Announcements.jsx";
import SystemSettings from "./pages/admin/SystemSettings.jsx";
import PersonalProfile from "./pages/admin/PersonalProfile.jsx";
import StaffRegister from "./pages/admin/StaffRegister.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<Homepage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/staff-register" element={<StaffRegister />} />
        <Route path="/changepassword" element={<Changepassword />} />
        <Route path="/force-change-password" element={<Changepassword />} />
        <Route path="/certificate/:referenceNo" element={<ProtectedRoute allowedRoles={["staff", "superadmin"]}><CertificatePage /></ProtectedRoute>} />

        <Route path="/resident" element={<ProtectedRoute allowedRoles={["resident"]}><ResidentLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ResidentDashboard />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="requests" element={<MyRequests />} />
          <Route path="request" element={<SubmitRequest />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="settings" element={<ResidentSettings />} />
          <Route path="messages" element={<MessagesPage />} />
        </Route>

        <Route path="/staff" element={<ProtectedRoute allowedRoles={["staff"]}><StaffLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<StaffDashboard />} />
          <Route path="approvals" element={<ResidentApproval />} />
          <Route path="residents" element={<Residents />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="profile" element={<PersonalProfile />} />
        </Route>

        <Route path="/admin" element={<ProtectedRoute allowedRoles={["superadmin"]}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="history" element={<TransactionHistory />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="settings" element={<SystemSettings />} />
          <Route path="profile" element={<PersonalProfile />} />
        </Route>

        <Route path="/superadmin" element={<Navigate to="/admin" replace />} />
        <Route path="/settings" element={<ProtectedRoute allowedRoles={["resident", "staff", "superadmin"]}><ResidentSettings /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
