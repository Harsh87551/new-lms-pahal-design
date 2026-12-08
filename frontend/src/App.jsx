import { BrowserRouter, Routes, Route, Navigate, useSearchParams, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ScrollToTop from "./components/common/ScrollToTop";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import StudentsPage from "./pages/StudentsPage";
import AdmissionsPage from "./pages/AdmissionsPage";
import AddStudentPage from "./pages/AddStudentPage";
import OutstandingFeePage from "./pages/OutstandingFeePage";
import ReceivedFeePage from "./pages/ReceivedFeePage";
import OnlineClassesPage from "./pages/OnlineClassesPage";
import CoursesPage from "./pages/CoursesPage";
import BatchesPage from "./pages/BatchesPage";
import ScholarshipTestPage from "./pages/ScholarshipTestPage";
import UserAccessPage from "./pages/UserAccessPage";
import OperationalSettingsPage from "./pages/OperationalSettingsPage";
import WebsiteSettingsPage from "./pages/WebsiteSettingsPage";
import PageStructurePage from "./pages/PageStructurePage";
import PerformanceReportPage from "./pages/PerformanceReportPage";
import CollegeDetailsPage from "./pages/CollegeDetailsPage";
import CentreDetailsView from "./pages/CentreDetailsView";
import ProfilePage from "./pages/ProfilePage";
import InstitutePage from "./pages/InstitutePage";
import IconMenuPage from "./pages/IconMenuPage";
import UserLogFilePage from "./pages/UserLogFilePage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import UserDashboardPage from "./pages/UserDashboardPage";
import LmsSubjectsPage from "./pages/LmsSubjectsPage";
import LmsLessonsPage from "./pages/LmsLessonsPage";
import LmsMaterialsPage from "./pages/LmsMaterialsPage";
import LmsAssignmentsPage from "./pages/LmsAssignmentsPage";
import LmsQuizzesPage from "./pages/LmsQuizzesPage";
import TestSeriesPage from "./pages/TestSeriesPage";
import TestQuestionBankPage from "./pages/TestQuestionBankPage";
import TestComprehensionsPage from "./pages/TestComprehensionsPage";
import TestReportsPage from "./pages/TestReportsPage";
import CreativeEvaluationPage from "./pages/CreativeEvaluationPage";
import LmsAttendancePage from "./pages/LmsAttendancePage";
import LmsAnnouncementsPage from "./pages/LmsAnnouncementsPage";
import EnquiriesPage from "./pages/EnquiriesPage";
import LeadManagerPage from "./pages/LeadManagerPage";
import LeadHistoryPage from "./pages/LeadHistoryPage";
import CollegeLeadsPage from "./pages/CollegeLeadsPage";
import DownloadQuestionLeadPage from "./pages/DownloadQuestionLeadPage";
import WorkWithUsPage from "./pages/WorkWithUsPage";
import InterestFormPage from "./pages/InterestFormPage";
import PartnerWithUsPage from "./pages/PartnerWithUsPage";
import ContactUsPage from "./pages/ContactUsPage";
import LeadIntegrationPage from "./pages/LeadIntegrationPage";
import HiddenItemsPage from "./pages/HiddenItemsPage";
import { getUserMainLandingRoute } from "./utils/userNavigation";
import { isRoutePermitted, getUserPermissionSet } from "./utils/permissionUtils";
import { useEffect } from "react";

const ProtectedRoute = ({ children, requiredRoute }) => {
  const { user, loading, isImpersonating } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        background: "#ebedf2",
        color: "#555"
      }}>
        Loading LMS...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const currentPath = requiredRoute || location.pathname;
  if (!isRoutePermitted(currentPath, user, isImpersonating)) {
    const fallback = getUserMainLandingRoute(user, isImpersonating);
    if (fallback !== currentPath) {
      return <Navigate to={fallback} replace />;
    }
    return <Navigate to="/user-dashboard" replace />;
  }

  return children;
};

const MasterAdminRoute = ({ children }) => {
  const { user, isImpersonating, loading } = useAuth();
  if (loading) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        background: "#ebedf2",
        color: "#555"
      }}>
        Loading LMS...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  const lowerRole = (user.role || "").toLowerCase();
  const lowerType = (user.type || "").toLowerCase();
  const lowerDesig = (user.designation || "").toLowerCase();
  const isAdmin =
    Number(user.id) === 1 ||
    Number(user.admin) === 1 ||
    lowerRole.includes("admin") ||
    lowerType.includes("admin") ||
    lowerDesig.includes("admin") ||
    lowerRole.includes("super") ||
    lowerType.includes("super") ||
    lowerDesig.includes("super");

  if (isImpersonating || !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

const DashboardRouteWrapper = () => {
  const { user, loading, isImpersonating } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const lowerRole = (user.role || "").toLowerCase();
  const lowerType = (user.type || "").toLowerCase();
  const lowerDesig = (user.designation || "").toLowerCase();
  const isPrivilegedAdmin = !isImpersonating &&
    (Number(user.admin) === 1 ||
      lowerRole.includes("super admin") ||
      lowerRole.includes("superadmin") ||
      lowerType.includes("super admin") ||
      lowerType.includes("superadmin") ||
      lowerDesig.includes("super admin") ||
      lowerDesig.includes("superadmin") ||
      lowerRole.includes("admin") ||
      lowerType.includes("admin") ||
      lowerDesig.includes("admin") ||
      lowerRole.includes("manager") ||
      lowerType.includes("manager") ||
      lowerDesig.includes("manager"));

  const permSet = getUserPermissionSet(user);
  const hasDashboardPerm =
    permSet.has(1) ||
    permSet.has(45) ||
    permSet.has(101) ||
    permSet.has(46) ||
    permSet.has(102);

  if (!isPrivilegedAdmin && !hasDashboardPerm) {
    const targetRoute = getUserMainLandingRoute(user, isImpersonating);
    if (targetRoute !== "/dashboard") {
      return <Navigate to={targetRoute} replace />;
    }
  }
  return <DashboardPage />;
};

const RootLandingRedirect = () => {
  const { user, loading, isImpersonating } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const targetRoute = getUserMainLandingRoute(user, isImpersonating);
  return <Navigate to={targetRoute} replace />;
};

const LogoutRouteHandler = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    logout().then(() => navigate("/login", { replace: true }));
  }, [logout, navigate]);
  return null;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/logout" element={<LogoutRouteHandler />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardRouteWrapper /></ProtectedRoute>} />
      <Route path="/admin-dashboard" element={<Navigate to="/dashboard" replace />} />
      <Route path="/user-dashboard" element={<ProtectedRoute><UserDashboardPage /></ProtectedRoute>} />

      {/* Pure LMS Core Academic Routes */}
      <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
      <Route path="/course-details" element={<Navigate to="/courses" replace />} />
      <Route path="/subjects" element={<ProtectedRoute><LmsSubjectsPage /></ProtectedRoute>} />
      <Route path="/batches" element={<ProtectedRoute><BatchesPage /></ProtectedRoute>} />
      <Route path="/batch-details" element={<Navigate to="/batches" replace />} />
      <Route path="/batchdetails" element={<Navigate to="/batches" replace />} />

      {/* Digital Classroom, Live Whiteboard Classes & Lectures */}
      <Route path="/classes" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/online-classes" element={<Navigate to="/classes" replace />} />
      <Route path="/live-class" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/live-classes" element={<Navigate to="/classes" replace />} />
      <Route path="/add-live-class" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/add-new-class" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/students-live" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/add-student-live" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/addclasses" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/lectures" element={<ProtectedRoute><OnlineClassesPage /></ProtectedRoute>} />
      <Route path="/lessons" element={<ProtectedRoute><LmsLessonsPage /></ProtectedRoute>} />
      <Route path="/materials" element={<ProtectedRoute><LmsMaterialsPage /></ProtectedRoute>} />

      {/* Assignments & Exams */}
      <Route path="/assignments" element={<ProtectedRoute><LmsAssignmentsPage /></ProtectedRoute>} />
      <Route path="/submissions" element={<ProtectedRoute><LmsAssignmentsPage /></ProtectedRoute>} />
      <Route path="/quizzes" element={<ProtectedRoute><LmsQuizzesPage /></ProtectedRoute>} />
      <Route path="/results" element={<ProtectedRoute><LmsQuizzesPage /></ProtectedRoute>} />
      <Route path="/test-series" element={<ProtectedRoute><TestSeriesPage /></ProtectedRoute>} />
      <Route path="/online-test-series" element={<Navigate to="/test-series" replace />} />
      <Route path="/mock-tests" element={<Navigate to="/test-series" replace />} />
      <Route path="/test-frontend" element={<Navigate to="/test-series" replace />} />
      <Route path="/question-bank" element={<ProtectedRoute><TestQuestionBankPage /></ProtectedRoute>} />
      <Route path="/question-bank/:testId" element={<ProtectedRoute><TestQuestionBankPage /></ProtectedRoute>} />
      <Route path="/questionbank_testseries" element={<ProtectedRoute><TestQuestionBankPage /></ProtectedRoute>} />
      <Route path="/test-series/questions" element={<ProtectedRoute><TestQuestionBankPage /></ProtectedRoute>} />
      <Route path="/test-series/questions/:testId" element={<ProtectedRoute><TestQuestionBankPage /></ProtectedRoute>} />
      <Route path="/test-series/comprehensions" element={<ProtectedRoute><TestComprehensionsPage /></ProtectedRoute>} />
      <Route path="/test-series/comprehensions/:testId" element={<ProtectedRoute><TestComprehensionsPage /></ProtectedRoute>} />
      <Route path="/comprehensions" element={<ProtectedRoute><TestComprehensionsPage /></ProtectedRoute>} />
      <Route path="/comprehension" element={<ProtectedRoute><TestComprehensionsPage /></ProtectedRoute>} />
      <Route path="/test-reports" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/test-reports/evaluate/:attemptId" element={<ProtectedRoute><CreativeEvaluationPage /></ProtectedRoute>} />
      <Route path="/test-reports/:testId" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/test-results" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/testreport" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/test-series/reports" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/test-series/reports/:testId" element={<ProtectedRoute><TestReportsPage /></ProtectedRoute>} />
      <Route path="/scholarship-test" element={<ProtectedRoute><ScholarshipTestPage /></ProtectedRoute>} />
      <Route path="/scholarship_test" element={<Navigate to="/scholarship-test" replace />} />
      <Route path="/scholarshiptest" element={<Navigate to="/scholarship-test" replace />} />

      {/* Students & Attendance */}
      <Route path="/students" element={<ProtectedRoute><StudentsPage /></ProtectedRoute>} />
      <Route path="/student-directory" element={<Navigate to="/students" replace />} />
      <Route path="/add-student" element={<ProtectedRoute><AddStudentPage /></ProtectedRoute>} />
      <Route path="/addstudents" element={<Navigate to="/add-student" replace />} />
      <Route path="/addstudent" element={<Navigate to="/add-student" replace />} />
      <Route path="/new-admission" element={<Navigate to="/add-student" replace />} />
      <Route path="/general-admission" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/coursewise-admission" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/admission" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/admissions" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/admission-details" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/attendance" element={<ProtectedRoute><LmsAttendancePage /></ProtectedRoute>} />

      {/* Fees Management */}
      <Route path="/fees" element={<ProtectedRoute><ReceivedFeePage /></ProtectedRoute>} />
      <Route path="/received-fee" element={<ProtectedRoute><ReceivedFeePage /></ProtectedRoute>} />
      <Route path="/received-fees" element={<Navigate to="/received-fee" replace />} />
      <Route path="/outstanding-fee" element={<ProtectedRoute><OutstandingFeePage /></ProtectedRoute>} />
      <Route path="/outstanding-fees" element={<Navigate to="/outstanding-fee" replace />} />

      {/* Reports & Communication */}
      <Route path="/announcements" element={<ProtectedRoute><LmsAnnouncementsPage /></ProtectedRoute>} />
      <Route path="/notice-board" element={<Navigate to="/announcements" replace />} />
      <Route path="/performance-report" element={<ProtectedRoute><PerformanceReportPage /></ProtectedRoute>} />
      <Route path="/performance_report" element={<Navigate to="/performance-report" replace />} />
      <Route path="/performancereport" element={<Navigate to="/performance-report" replace />} />
      <Route path="/centre-details" element={<ProtectedRoute><CentreDetailsView /></ProtectedRoute>} />
      <Route path="/centre_details" element={<Navigate to="/centre-details" replace />} />
      <Route path="/college-details" element={<ProtectedRoute><CollegeDetailsPage /></ProtectedRoute>} />
      <Route path="/college_details" element={<Navigate to="/centre-details" replace />} />
      <Route path="/collegedetails" element={<Navigate to="/centre-details" replace />} />
      <Route path="/branches" element={<Navigate to="/centre-details" replace />} />

      {/* Administration & Configuration */}
      <Route path="/hidden-items" element={<ProtectedRoute><HiddenItemsPage /></ProtectedRoute>} />
      <Route path="/hidden_items" element={<Navigate to="/hidden-items" replace />} />
      <Route path="/hiddenitems" element={<Navigate to="/hidden-items" replace />} />
      <Route path="/settings" element={<ProtectedRoute><OperationalSettingsPage /></ProtectedRoute>} />
      <Route path="/website-settings" element={<ProtectedRoute><WebsiteSettingsPage /></ProtectedRoute>} />
      <Route path="/website-setting" element={<ProtectedRoute><WebsiteSettingsPage /></ProtectedRoute>} />
      <Route path="/website_settings" element={<Navigate to="/website-settings" replace />} />
      <Route path="/page-structure-lms" element={<MasterAdminRoute><PageStructurePage /></MasterAdminRoute>} />
      <Route path="/page_structure" element={<MasterAdminRoute><PageStructurePage /></MasterAdminRoute>} />
      <Route path="/page-structure" element={<MasterAdminRoute><PageStructurePage /></MasterAdminRoute>} />
      <Route path="/coder-page-structure" element={<MasterAdminRoute><PageStructurePage coderMode={true} /></MasterAdminRoute>} />
      <Route path="/coder-lms-page-structure" element={<MasterAdminRoute><PageStructurePage coderMode={true} /></MasterAdminRoute>} />
      <Route path="/dev-page-structure" element={<MasterAdminRoute><PageStructurePage coderMode={true} /></MasterAdminRoute>} />
      <Route path="/icon-menu" element={<MasterAdminRoute><IconMenuPage /></MasterAdminRoute>} />
      <Route path="/icon_menu" element={<MasterAdminRoute><IconMenuPage /></MasterAdminRoute>} />
      <Route path="/menu-icon" element={<MasterAdminRoute><IconMenuPage /></MasterAdminRoute>} />
      <Route path="/menu" element={<Navigate to="/icon-menu" replace />} />
      <Route path="/user-access" element={<ProtectedRoute><UserAccessPage /></ProtectedRoute>} />
      <Route path="/user_access" element={<Navigate to="/user-access" replace />} />
      <Route path="/hrmembers" element={<Navigate to="/user-access" replace />} />
      <Route path="/user-members" element={<Navigate to="/user-access" replace />} />
      <Route path="/user-log-file" element={<ProtectedRoute><UserLogFilePage /></ProtectedRoute>} />
      <Route path="/logfiles" element={<ProtectedRoute><UserLogFilePage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/institute" element={<ProtectedRoute><InstitutePage /></ProtectedRoute>} />
      <Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />

      {/* CRM Lead & Enquiry Management Routes */}
      <Route path="/enquiries" element={<ProtectedRoute><EnquiriesPage /></ProtectedRoute>} />
      <Route path="/enquiry-details" element={<ProtectedRoute><EnquiriesPage /></ProtectedRoute>} />
      <Route path="/enquiry" element={<Navigate to="/enquiry-details" replace />} />
      <Route path="/lead-details" element={<ProtectedRoute><LeadManagerPage /></ProtectedRoute>} />
      <Route path="/lead_history" element={<ProtectedRoute><LeadHistoryPage /></ProtectedRoute>} />
      <Route path="/lead-history" element={<ProtectedRoute><LeadHistoryPage /></ProtectedRoute>} />
      <Route path="/lead-manager" element={<ProtectedRoute><LeadManagerPage /></ProtectedRoute>} />
      <Route path="/leads" element={<Navigate to="/lead-details" replace />} />
      <Route path="/college-leads" element={<ProtectedRoute><CollegeLeadsPage /></ProtectedRoute>} />
      <Route path="/college-lead" element={<Navigate to="/college-leads" replace />} />
      <Route path="/college-lead-manager" element={<Navigate to="/college-leads" replace />} />
      <Route path="/download-question-lead" element={<ProtectedRoute><DownloadQuestionLeadPage /></ProtectedRoute>} />
      <Route path="/download-question-leads" element={<Navigate to="/download-question-lead" replace />} />
      <Route path="/download_question_lead" element={<Navigate to="/download-question-lead" replace />} />
      <Route path="/work-with-us" element={<ProtectedRoute><WorkWithUsPage /></ProtectedRoute>} />
      <Route path="/work_with_us" element={<Navigate to="/work-with-us" replace />} />
      <Route path="/workwithus" element={<Navigate to="/work-with-us" replace />} />
      <Route path="/interest-form" element={<ProtectedRoute><InterestFormPage /></ProtectedRoute>} />
      <Route path="/interest_form" element={<Navigate to="/interest-form" replace />} />
      <Route path="/interestform" element={<Navigate to="/interest-form" replace />} />
      <Route path="/partner-with-us" element={<ProtectedRoute><PartnerWithUsPage /></ProtectedRoute>} />
      <Route path="/partner_with_us" element={<Navigate to="/partner-with-us" replace />} />
      <Route path="/partnerwithus" element={<Navigate to="/partner-with-us" replace />} />
      <Route path="/contact-us" element={<ProtectedRoute><ContactUsPage /></ProtectedRoute>} />
      <Route path="/contact_us" element={<Navigate to="/contact-us" replace />} />
      <Route path="/contactus" element={<Navigate to="/contact-us" replace />} />
      <Route path="/contact-for-query" element={<Navigate to="/contact-us" replace />} />
      <Route path="/integration" element={<ProtectedRoute><LeadIntegrationPage /></ProtectedRoute>} />
      <Route path="/lead-integration" element={<Navigate to="/integration" replace />} />
      <Route path="/lead_integration" element={<Navigate to="/integration" replace />} />
      <Route path="/leadintegration" element={<Navigate to="/integration" replace />} />
      <Route path="/lead-source" element={<Navigate to="/settings?tab=lead-source" replace />} />
      <Route path="/leadsource" element={<Navigate to="/settings?tab=lead-source" replace />} />
      <Route path="/lead-status" element={<Navigate to="/settings?tab=lead-status" replace />} />
      <Route path="/leadstatus" element={<Navigate to="/settings?tab=lead-status" replace />} />
      <Route path="/lead-sub-stage" element={<Navigate to="/settings?tab=lead-sub-stage" replace />} />
      <Route path="/lead_sub_stage" element={<Navigate to="/settings?tab=lead-sub-stage" replace />} />

      <Route path="/" element={<RootLandingRedirect />} />
      <Route path="*" element={<RootLandingRedirect />} />
    </Routes>
  );
};

const getAppBasename = () => {
  if (typeof window !== "undefined") {
    return window.location.pathname.startsWith("/lms") ? "/lms" : "";
  }
  return "";
};

export default function App() {
  useEffect(() => {
    const handleWheelCapture = (e) => {
      const active = document.activeElement;
      if (active && active.tagName === "INPUT" && active.type === "number") {
        active.blur();
      }
      if (e.target && e.target.tagName === "INPUT" && e.target.type === "number") {
        e.target.blur();
      }
    };
    document.addEventListener("wheel", handleWheelCapture, { passive: true, capture: true });
    return () => document.removeEventListener("wheel", handleWheelCapture, { capture: true });
  }, []);

  return (
    <BrowserRouter basename={getAppBasename()}>
      <ScrollToTop />
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
