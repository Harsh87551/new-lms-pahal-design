import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Layout from "./components/Layout";

import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ProfilePage from "./pages/ProfilePage";
import CoursesPage from "./pages/CoursesPage";
import BatchesPage from "./pages/BatchesPage";
import LiveClassesPage from "./pages/LiveClassesPage";
import AttendancePage from "./pages/AttendancePage";
import StudyMaterialsPage from "./pages/StudyMaterialsPage";
import AssignmentsPage from "./pages/AssignmentsPage";
import TestSeriesPage from "./pages/TestSeriesPage";
import ResultsPage from "./pages/ResultsPage";
import FeeDetailsPage from "./pages/FeeDetailsPage";
import CertificatesPage from "./pages/CertificatesPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import SupportPage from "./pages/SupportPage";

const ProtectedRoute = ({ children }) => {
  const { student, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          fontSize: "15px",
          fontWeight: 600,
          color: "#475569",
        }}
      >
        Authenticating Student Portal...
      </div>
    );
  }

  if (!student) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Student Portal Routes */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/batches" element={<BatchesPage />} />
            <Route path="/classes" element={<LiveClassesPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/materials" element={<StudyMaterialsPage />} />
            <Route path="/assignments" element={<AssignmentsPage />} />
            <Route path="/tests" element={<TestSeriesPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/fees" element={<FeeDetailsPage />} />
            <Route path="/certificates" element={<CertificatesPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/support" element={<SupportPage />} />
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </ThemeProvider>
);
}

export default App;
