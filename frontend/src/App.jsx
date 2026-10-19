import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ScrollToTop from "./components/common/ScrollToTop";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import StudentsPage from "./pages/StudentsPage";
import AddStudentPage from "./pages/AddStudentPage";
import AdmissionsPage from "./pages/AdmissionsPage";
import EnquiriesPage from "./pages/EnquiriesPage";
import OutstandingFeePage from "./pages/OutstandingFeePage";
import ReceivedFeePage from "./pages/ReceivedFeePage";
import OnlineClassesPage from "./pages/OnlineClassesPage";
import LeadManagerPage from "./pages/LeadManagerPage";
import CollegeLeadsPage from "./pages/CollegeLeadsPage";
import DownloadQuestionLeadPage from "./pages/DownloadQuestionLeadPage";
import WorkWithUsPage from "./pages/WorkWithUsPage";
import InterestFormPage from "./pages/InterestFormPage";
import PartnerWithUsPage from "./pages/PartnerWithUsPage";
import ScholarshipTestPage from "./pages/ScholarshipTestPage";
import ContactUsPage from "./pages/ContactUsPage";
import UserAccessPage from "./pages/UserAccessPage";
import OperationalSettingsPage from "./pages/OperationalSettingsPage";
import WebsiteSettingsPage from "./pages/WebsiteSettingsPage";
import PageStructurePage from "./pages/PageStructurePage";
import PerformanceReportPage from "./pages/PerformanceReportPage";
import CollegeDetailsPage from "./pages/CollegeDetailsPage";
import ProfilePage from "./pages/ProfilePage";
import InstitutePage from "./pages/InstitutePage";
import IconMenuPage from "./pages/IconMenuPage";
import LeadIntegrationPage from "./pages/LeadIntegrationPage";
import UserLogFilePage from "./pages/UserLogFilePage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import UserDashboardPage from "./pages/UserDashboardPage";
import { getUserMainLandingRoute } from "./utils/userNavigation";
const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth();
    if (loading) {
        return (<div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "100vh",
                background: "#ebedf2",
                color: "#555"
            }}>
        Loading...
      </div>);
    }
    if (!user) {
        return <Navigate to="/login" replace/>;
    }
    return children;
};
const MasterAdminRoute = ({ children }) => {
    const { user, isImpersonating, loading } = useAuth();
    if (loading) {
        return (<div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "100vh",
                background: "#ebedf2",
                color: "#555"
            }}>
        Loading...
      </div>);
    }
    if (!user) {
        return <Navigate to="/login" replace/>;
    }
    // Only master admin (ID 1, not impersonating another user) can access Page Structure & Menu Icon
    if (isImpersonating || Number(user.id) !== 1) {
        return <Navigate to="/dashboard" replace/>;
    }
    return children;
};
// If student_id or search is passed, show AdmissionsPage; otherwise redirect to /students?action=add
const AdmissionRouteWrapper = () => {
    const [params] = useSearchParams();
    const studentId = params.get("student_id") || params.get("newstudentid") || params.get("search");
    if (!studentId) {
        return <Navigate to="/addstudents" replace/>;
    }
    return <AdmissionsPage />;
};
// Automatic dashboard / primary route redirection based on active user type & permissions
const DashboardRouteWrapper = () => {
    const { user, loading, isImpersonating } = useAuth();
    if (loading)
        return null;
    if (!user)
        return <Navigate to="/login" replace/>;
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
    if (!isPrivilegedAdmin) {
        const targetRoute = getUserMainLandingRoute(user, isImpersonating);
        if (targetRoute !== "/dashboard") {
            return <Navigate to={targetRoute} replace/>;
        }
    }
    return <DashboardPage />;
};
const RootLandingRedirect = () => {
    const { user, loading, isImpersonating } = useAuth();
    if (loading)
        return null;
    if (!user)
        return <Navigate to="/login" replace/>;
    const targetRoute = getUserMainLandingRoute(user, isImpersonating);
    return <Navigate to={targetRoute} replace/>;
};
const AppRoutes = () => {
    return (<Routes>
      <Route path="/login" element={<LoginPage />}/>
      <Route path="/dashboard" element={<ProtectedRoute>
            <DashboardRouteWrapper />
          </ProtectedRoute>}/>
      <Route path="/user-dashboard" element={<ProtectedRoute>
            <UserDashboardPage />
          </ProtectedRoute>}/>
      <Route path="/students" element={<ProtectedRoute>
            <StudentsPage />
          </ProtectedRoute>}/>
      <Route path="/admission" element={<ProtectedRoute>
            <AdmissionRouteWrapper />
          </ProtectedRoute>}/>
      <Route path="/admissions" element={<ProtectedRoute>
            <AdmissionsPage />
          </ProtectedRoute>}/>
      <Route path="/enquiries" element={<ProtectedRoute>
            <EnquiriesPage />
          </ProtectedRoute>}/>
      <Route path="/enquiry-details" element={<ProtectedRoute>
            <EnquiriesPage />
          </ProtectedRoute>}/>
      <Route path="/enquiry" element={<Navigate to="/enquiry-details" replace/>}/>
      <Route path="/fees" element={<ProtectedRoute>
            <ReceivedFeePage />
          </ProtectedRoute>}/>
      <Route path="/received-fee" element={<ProtectedRoute>
            <ReceivedFeePage />
          </ProtectedRoute>}/>
      <Route path="/received-fees" element={<Navigate to="/received-fee" replace/>}/>
      <Route path="/outstanding-fee" element={<ProtectedRoute>
            <OutstandingFeePage />
          </ProtectedRoute>}/>
      <Route path="/outstanding-fees" element={<Navigate to="/outstanding-fee" replace/>}/>
      <Route path="/classes" element={<ProtectedRoute>
            <OnlineClassesPage />
          </ProtectedRoute>}/>
      <Route path="/lead-manager" element={<ProtectedRoute>
            <LeadManagerPage />
          </ProtectedRoute>}/>
      <Route path="/college-lead" element={<ProtectedRoute>
            <CollegeLeadsPage />
          </ProtectedRoute>}/>
      <Route path="/college-leads" element={<ProtectedRoute>
            <CollegeLeadsPage />
          </ProtectedRoute>}/>
      <Route path="/college-lead-manager" element={<ProtectedRoute>
            <CollegeLeadsPage />
          </ProtectedRoute>}/>
      <Route path="/download-question-lead" element={<ProtectedRoute>
            <DownloadQuestionLeadPage />
          </ProtectedRoute>}/>
      <Route path="/download-question-leads" element={<ProtectedRoute>
            <DownloadQuestionLeadPage />
          </ProtectedRoute>}/>
      <Route path="/download_question_lead" element={<ProtectedRoute>
            <DownloadQuestionLeadPage />
          </ProtectedRoute>}/>
      <Route path="/work-with-us" element={<ProtectedRoute>
            <WorkWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/work_with_us" element={<ProtectedRoute>
            <WorkWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/workwithus" element={<ProtectedRoute>
            <WorkWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/interest-form" element={<ProtectedRoute>
            <InterestFormPage />
          </ProtectedRoute>}/>
      <Route path="/interest_form" element={<ProtectedRoute>
            <InterestFormPage />
          </ProtectedRoute>}/>
      <Route path="/interestform" element={<ProtectedRoute>
            <InterestFormPage />
          </ProtectedRoute>}/>
      <Route path="/partner-with-us" element={<ProtectedRoute>
            <PartnerWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/partner_with_us" element={<ProtectedRoute>
            <PartnerWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/partnerwithus" element={<ProtectedRoute>
            <PartnerWithUsPage />
          </ProtectedRoute>}/>
      <Route path="/scholarship-test" element={<ProtectedRoute>
            <ScholarshipTestPage />
          </ProtectedRoute>}/>
      <Route path="/scholarship_test" element={<ProtectedRoute>
            <ScholarshipTestPage />
          </ProtectedRoute>}/>
      <Route path="/scholarshiptest" element={<ProtectedRoute>
            <ScholarshipTestPage />
          </ProtectedRoute>}/>
      <Route path="/contact-us" element={<ProtectedRoute>
            <ContactUsPage />
          </ProtectedRoute>}/>
      <Route path="/contact_us" element={<ProtectedRoute>
            <ContactUsPage />
          </ProtectedRoute>}/>
      <Route path="/contactus" element={<ProtectedRoute>
            <ContactUsPage />
          </ProtectedRoute>}/>
      <Route path="/contact-for-query" element={<ProtectedRoute>
            <ContactUsPage />
          </ProtectedRoute>}/>
      <Route path="/user-access" element={<ProtectedRoute>
            <UserAccessPage />
          </ProtectedRoute>}/>
      <Route path="/performance-report" element={<ProtectedRoute>
            <PerformanceReportPage />
          </ProtectedRoute>}/>
      <Route path="/performance_report" element={<ProtectedRoute>
            <PerformanceReportPage />
          </ProtectedRoute>}/>
      <Route path="/performancereport" element={<ProtectedRoute>
            <PerformanceReportPage />
          </ProtectedRoute>}/>
      <Route path="/college-details" element={<ProtectedRoute>
            <CollegeDetailsPage />
          </ProtectedRoute>}/>
      <Route path="/college_details" element={<ProtectedRoute>
            <CollegeDetailsPage />
          </ProtectedRoute>}/>
      <Route path="/collegedetails" element={<ProtectedRoute>
            <CollegeDetailsPage />
          </ProtectedRoute>}/>
      <Route path="/settings" element={<ProtectedRoute>
            <OperationalSettingsPage />
          </ProtectedRoute>}/>
      <Route path="/website-settings" element={<ProtectedRoute>
            <WebsiteSettingsPage />
          </ProtectedRoute>}/>
      <Route path="/website-setting" element={<ProtectedRoute>
            <WebsiteSettingsPage />
          </ProtectedRoute>}/>
      <Route path="/website_settings" element={<Navigate to="/settings?tab=website-settings" replace/>}/>
      <Route path="/website_setting" element={<Navigate to="/settings?tab=website-settings" replace/>}/>
      <Route path="/websitesettings" element={<Navigate to="/settings?tab=website-settings" replace/>}/>
      <Route path="/websitesetting" element={<Navigate to="/settings?tab=website-settings" replace/>}/>
      <Route path="/integration" element={<ProtectedRoute>
            <LeadIntegrationPage />
          </ProtectedRoute>}/>
      <Route path="/lead-integration" element={<ProtectedRoute>
            <LeadIntegrationPage />
          </ProtectedRoute>}/>
      <Route path="/lead_integration" element={<Navigate to="/integration" replace/>}/>
      <Route path="/leadintegration" element={<Navigate to="/integration" replace/>}/>
      <Route path="/lead-source" element={<Navigate to="/settings?tab=lead-source" replace/>}/>
      <Route path="/leadsource" element={<Navigate to="/settings?tab=lead-source" replace/>}/>
      <Route path="/page_structure" element={<MasterAdminRoute>
            <PageStructurePage />
          </MasterAdminRoute>}/>
      <Route path="/page-structure" element={<MasterAdminRoute>
            <PageStructurePage />
          </MasterAdminRoute>}/>
      {/* Add Student Routes */}
      <Route path="/add-student" element={<ProtectedRoute>
            <AddStudentPage />
          </ProtectedRoute>}/>
      <Route path="/addstudents" element={<Navigate to="/add-student" replace/>}/>
      <Route path="/addstudent" element={<Navigate to="/add-student" replace/>}/>
      <Route path="/general-admission" element={<Navigate to="/add-student" replace/>}/>
      <Route path="/coursewise-admission" element={<Navigate to="/add-student" replace/>}/>
      <Route path="/new-admission" element={<Navigate to="/add-student" replace/>}/>
      <Route path="/student-directory" element={<Navigate to="/students" replace/>}/>
      <Route path="/admin-dashboard" element={<Navigate to="/dashboard" replace/>}/>
      <Route path="/lead-details" element={<ProtectedRoute>
            <LeadManagerPage />
          </ProtectedRoute>}/>
      <Route path="/hrmembers" element={<ProtectedRoute>
            <UserAccessPage />
          </ProtectedRoute>}/>
      <Route path="/user-access" element={<ProtectedRoute><UserAccessPage /></ProtectedRoute>}/>
      <Route path="/user_access" element={<ProtectedRoute><UserAccessPage /></ProtectedRoute>}/>
      <Route path="/user-members" element={<ProtectedRoute><UserAccessPage /></ProtectedRoute>}/>
      <Route path="/usermembers" element={<ProtectedRoute><UserAccessPage /></ProtectedRoute>}/>
      <Route path="/branches" element={<ProtectedRoute><OperationalSettingsPage defaultTab="branches"/></ProtectedRoute>}/>
      <Route path="/centre-details" element={<ProtectedRoute><OperationalSettingsPage defaultTab="branches"/></ProtectedRoute>}/>
      <Route path="/center-details" element={<Navigate to="/centre-details" replace/>}/>
      <Route path="/centredetails" element={<Navigate to="/centre-details" replace/>}/>
      <Route path="/courses" element={<ProtectedRoute><OperationalSettingsPage defaultTab="courses"/></ProtectedRoute>}/>
      <Route path="/course-details" element={<ProtectedRoute><OperationalSettingsPage defaultTab="courses"/></ProtectedRoute>}/>
      <Route path="/batches" element={<ProtectedRoute><OperationalSettingsPage defaultTab="batches"/></ProtectedRoute>}/>
      <Route path="/batch-details" element={<ProtectedRoute><OperationalSettingsPage defaultTab="batches"/></ProtectedRoute>}/>
      <Route path="/batchdetails" element={<Navigate to="/batches" replace/>}/>
      <Route path="/lead-source" element={<ProtectedRoute><OperationalSettingsPage defaultTab="lead-source"/></ProtectedRoute>}/>
      <Route path="/lead-status" element={<ProtectedRoute><OperationalSettingsPage defaultTab="lead-status"/></ProtectedRoute>}/>
      <Route path="/leadstatus" element={<Navigate to="/lead-status" replace/>}/>
      <Route path="/lead-sub-stage" element={<ProtectedRoute><OperationalSettingsPage defaultTab="lead-sub-stage"/></ProtectedRoute>}/>
      <Route path="/lead_sub_stage" element={<Navigate to="/lead-sub-stage" replace/>}/>
      <Route path="/user-log-file" element={<ProtectedRoute><UserLogFilePage /></ProtectedRoute>}/>
      <Route path="/user_log_file" element={<Navigate to="/logfiles" replace/>}/>
      <Route path="/log-files" element={<Navigate to="/logfiles" replace/>}/>
      <Route path="/logfiles" element={<ProtectedRoute><UserLogFilePage /></ProtectedRoute>}/>
      <Route path="/profile" element={<ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>}/>
      <Route path="/institute" element={<ProtectedRoute>
            <InstitutePage />
          </ProtectedRoute>}/>
      <Route path="/institutes" element={<ProtectedRoute>
            <InstitutePage />
          </ProtectedRoute>}/>
      <Route path="/super-admin" element={<ProtectedRoute>
            <InstitutePage />
          </ProtectedRoute>}/>
      <Route path="/superadmin" element={<ProtectedRoute>
            <InstitutePage />
          </ProtectedRoute>}/>
      <Route path="/icon-menu" element={<MasterAdminRoute>
            <IconMenuPage />
          </MasterAdminRoute>}/>
      <Route path="/icon_menu" element={<MasterAdminRoute>
            <IconMenuPage />
          </MasterAdminRoute>}/>
      <Route path="/menu-icon" element={<MasterAdminRoute>
            <IconMenuPage />
          </MasterAdminRoute>}/>
      <Route path="/menu" element={<MasterAdminRoute>
            <IconMenuPage />
          </MasterAdminRoute>}/>
      <Route path="/menus" element={<MasterAdminRoute>
            <IconMenuPage />
          </MasterAdminRoute>}/>

      <Route path="/change-password" element={<ProtectedRoute>
            <ChangePasswordPage />
          </ProtectedRoute>}/>
      <Route path="/changepassword" element={<ProtectedRoute>
            <ChangePasswordPage />
          </ProtectedRoute>}/>
      <Route path="/" element={<RootLandingRedirect />}/>
      <Route path="*" element={<RootLandingRedirect />}/>
    </Routes>);
};
export default function App() {
    return (<BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>);
}
