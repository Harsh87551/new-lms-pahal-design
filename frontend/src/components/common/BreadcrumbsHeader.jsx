import React from "react";
import { useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Video,
  FolderOpen,
  CheckSquare,
  HelpCircle,
  Trophy,
  GraduationCap,
  Users,
  UserPlus,
  UserCheck,
  CalendarCheck,
  CreditCard,
  AlertCircle,
  Megaphone,
  TrendingUp,
  Building,
  Building2,
  Settings,
  Globe,
  ListTree,
  Sparkles,
  ShieldCheck,
  FileText,
  User,
  KeyRound,
  Download,
  Upload,
} from "lucide-react";

const routeTitleMap = {
  "/dashboard": "Dashboard",
  "/user-dashboard": "User Dashboard",
  "/courses": "Course Management",
  "/course-details": "Course Management",
  "/subjects": "Subjects & Academic Modules",
  "/batches": "Batches & Cohorts",
  "/batch-details": "Batches & Cohorts",
  "/batchdetails": "Batches & Cohorts",
  "/classes": "Online Classes Directory",
  "/online-classes": "Online Classes Directory",
  "/lessons": "Video Lectures & Recorded Classes",
  "/materials": "Study Materials & Notes",
  "/assignments": "Assignments & Homework Submissions",
  "/submissions": "Assignments & Homework Submissions",
  "/quizzes": "Quizzes & Mock Test Series",
  "/results": "Quizzes & Mock Test Series",
  "/test-series": "Online Test Series Management",
  "/online-test-series": "Online Test Series Management",
  "/mock-tests": "Online Test Series Management",
  "/scholarship-test": "Scholarship Exam Leads",
  "/scholarship_test": "Scholarship Exam Leads",
  "/students": "Student Directory",
  "/student-directory": "Student Directory",
  "/add-student": "Add New Student",
  "/addstudent": "Add New Student",
  "/admissions": "General Admission",
  "/admission": "General Admission",
  "/attendance": "Daily Student Attendance Tracker",
  "/received-fee": "Received Fees Collection",
  "/fees": "Received Fees Collection",
  "/outstanding-fee": "Outstanding Fees Management",
  "/announcements": "Notice Board & Announcements",
  "/notice-board": "Notice Board & Announcements",
  "/performance-report": "Performance Report",
  "/college-details": "Centre & Branch Details",
  "/centre-details": "Centre & Branch Details",
  "/centre_details": "Centre & Branch Details",
  "/college_details": "Centre & Branch Details",
  "/collegedetails": "Centre & Branch Details",
  "/branches": "Centre & Branch Details",
  "/settings": "Operational Settings",
  "/website-settings": "Website Settings",
  "/website-setting": "Website Settings",
  "/website_settings": "Website Settings",
  "/page-structure": "Page Structure & Sidebar",
  "/page-structure-lms": "Page Structure & Sidebar",
  "/page_structure": "Page Structure & Sidebar",
  "/icon-menu": "Icon Menu Management",
  "/icon_menu": "Icon Menu Management",
  "/menu-icon": "Icon Menu Management",
  "/user-access": "User Access & Permissions",
  "/user_access": "User Access & Permissions",
  "/user-members": "User Access & Permissions",
  "/hrmembers": "User Access & Permissions",
  "/user-log-file": "User Log File & Audit Trail",
  "/logfiles": "User Log File & Audit Trail",
  "/profile": "User Profile & Credentials",
  "/institute": "Institute Profile",
  "/change-password": "Change Password",
  "/changepassword": "Change Password",
  "/student-portal": "Student Learning Portal",
};

const routeSubtitleMap = {
  "/dashboard":
    "Welcome back! 👋 Here's a quick overview of your learning platform.",
  "/user-dashboard":
    "Personalized counselor activity, student follow-ups, and daily target metrics.",
  "/courses":
    "Manage, filter, and track all course curriculum and academic records.",
  "/course-details":
    "Manage, filter, and track all course curriculum and academic records.",
  "/subjects":
    "Manage design entrance syllabi, core competencies, and curriculum modules.",
  "/batches":
    "Organize academic batches, assign faculty mentors, and configure classroom schedules.",
  "/batch-details":
    "Organize academic batches, assign faculty mentors, and configure classroom schedules.",
  "/classes":
    "Manage online live classes, Zoom meeting credentials, YouTube links, and class schedules.",
  "/online-classes":
    "Manage online live classes, Zoom meeting credentials, YouTube links, and class schedules.",
  "/lessons":
    "Organize design masterclasses, 2D/3D studio demos, and recorded entrance tutorials.",
  "/materials":
    "Course syllabus handouts, design eBooks, previous year question papers, and solutions.",
  "/assignments":
    "Assign sketching challenges, studio tasks, portfolio critiques, and grade student submissions.",
  "/submissions":
    "Assign sketching challenges, studio tasks, portfolio critiques, and grade student submissions.",
  "/quizzes":
    "Timed entrance mock examinations, NID/UCEED simulation tests, and automated scorecards.",
  "/results":
    "Timed entrance mock examinations, NID/UCEED simulation tests, and automated scorecards.",
  "/test-series":
    "Manage full-length test series, entrance mock tests, and practice papers.",
  "/online-test-series":
    "Manage full-length test series, entrance mock tests, and practice papers.",
  "/mock-tests":
    "Manage full-length test series, entrance mock tests, and practice papers.",
  "/scholarship-test":
    "Manage scholarship exam applicants, test scores, discount authorizations, and enrollments.",
  "/scholarship_test":
    "Manage scholarship exam applicants, test scores, discount authorizations, and enrollments.",
  "/students":
    "Search, filter, manage admissions, and view complete student educational records.",
  "/add-student":
    "Register and enroll a new student into the academy LMS database.",
  "/admissions":
    "Fast, dynamic student enrollment, course registration, and fee calculation management.",
  "/admission":
    "Fast, dynamic student enrollment, course registration, and fee calculation management.",
  "/attendance":
    "Record daily lecture, classroom studio, and mock examination attendance for enrolled batches.",
  "/received-fee":
    "Comprehensive fee receipt tracking, revenue collection reports, and payment logs.",
  "/received-fees":
    "Comprehensive fee receipt tracking, revenue collection reports, and payment logs.",
  "/fees":
    "Comprehensive fee receipt tracking, revenue collection reports, and payment logs.",
  "/outstanding-fee":
    "Real-time outstanding balance tracking and fee recovery management.",
  "/outstanding-fees":
    "Real-time outstanding balance tracking and fee recovery management.",
  "/announcements":
    "Broadcast examination date updates, studio project schedules, and institutional alerts.",
  "/notice-board":
    "Broadcast examination date updates, studio project schedules, and institutional alerts.",
  "/performance-report":
    "Comprehensive analytics on center revenues, counselor conversions, and lead velocity.",
  "/performance_report":
    "Comprehensive analytics on center revenues, counselor conversions, and lead velocity.",
  "/performancereport":
    "Comprehensive analytics on center revenues, counselor conversions, and lead velocity.",
  "/college-details":
    "Manage partner colleges, affiliated institutions, cutoffs, and admissions quota.",
  "/centre-details":
    "Manage partner colleges, affiliated institutions, cutoffs, and admissions quota.",
  "/centre_details":
    "Manage partner colleges, affiliated institutions, cutoffs, and admissions quota.",
  "/college_details":
    "Manage partner colleges, affiliated institutions, cutoffs, and admissions quota.",
  "/settings":
    "Configure academy master data, courses, lead statuses, centers, and system parameters.",
  "/website-settings":
    "Configure banners, notification tickers, home page sections, and website data.",
  "/website-setting":
    "Configure banners, notification tickers, home page sections, and website data.",
  "/website_settings":
    "Configure banners, notification tickers, home page sections, and website data.",
  "/page-structure":
    "Configure navigation menus, role permissions, and sidebar icon linkages.",
  "/page-structure-lms":
    "Configure navigation menus, role permissions, and sidebar icon linkages.",
  "/page_structure":
    "Configure navigation menus, role permissions, and sidebar icon linkages.",
  "/icon-menu":
    "Configure quick-access icon menus, shortcuts, and dashboard linkages.",
  "/icon_menu":
    "Configure quick-access icon menus, shortcuts, and dashboard linkages.",
  "/menu-icon":
    "Configure quick-access icon menus, shortcuts, and dashboard linkages.",
  "/user-access":
    "Configure staff user accounts, role authorizations, and operational privileges.",
  "/user_access":
    "Configure staff user accounts, role authorizations, and operational privileges.",
  "/user-members":
    "Configure staff user accounts, role authorizations, and operational privileges.",
  "/hrmembers":
    "Configure staff user accounts, role authorizations, and operational privileges.",
  "/user-log-file":
    "Track system user activity logs, login trails, and security audit events.",
  "/logfiles":
    "Track system user activity logs, login trails, and security audit events.",
  "/profile":
    "Manage your administrative credentials, personal details, contact information, and assigned center access.",
  "/institute":
    "View and configure institutional accreditation, centers, and branch metadata.",
  "/change-password":
    "Update your account security password and authentication credentials.",
  "/changepassword":
    "Update your account security password and authentication credentials.",
  "/student-portal":
    "Student learning resources, enrolled batches, mock tests, and attendance record.",
};

const routeIconMap = {
  "/dashboard": LayoutDashboard,
  "/user-dashboard": LayoutDashboard,
  "/courses": BookOpen,
  "/course-details": BookOpen,
  "/subjects": BookOpen,
  "/batches": Layers,
  "/batch-details": Layers,
  "/batchdetails": Layers,
  "/classes": Video,
  "/online-classes": Video,
  "/lessons": Video,
  "/materials": FolderOpen,
  "/assignments": CheckSquare,
  "/submissions": CheckSquare,
  "/quizzes": HelpCircle,
  "/results": HelpCircle,
  "/test-series": Trophy,
  "/online-test-series": Trophy,
  "/mock-tests": Trophy,
  "/scholarship-test": GraduationCap,
  "/scholarship_test": GraduationCap,
  "/students": Users,
  "/student-directory": Users,
  "/add-student": UserPlus,
  "/addstudent": UserPlus,
  "/admission": UserCheck,
  "/admissions": UserCheck,
  "/attendance": CalendarCheck,
  "/fees": CreditCard,
  "/received-fee": CreditCard,
  "/received-fees": CreditCard,
  "/outstanding-fee": AlertCircle,
  "/outstanding-fees": AlertCircle,
  "/announcements": Megaphone,
  "/notice-board": Megaphone,
  "/performance-report": TrendingUp,
  "/performance_report": TrendingUp,
  "/performancereport": TrendingUp,
  "/centre-details": Building,
  "/college-details": Building,
  "/centre_details": Building,
  "/college_details": Building,
  "/settings": Settings,
  "/website-settings": Globe,
  "/website-setting": Globe,
  "/website_settings": Globe,
  "/page-structure": ListTree,
  "/page-structure-lms": ListTree,
  "/page_structure": ListTree,
  "/icon-menu": Sparkles,
  "/icon_menu": Sparkles,
  "/menu-icon": Sparkles,
  "/user-access": ShieldCheck,
  "/user_access": ShieldCheck,
  "/user-members": ShieldCheck,
  "/hrmembers": ShieldCheck,
  "/user-log-file": FileText,
  "/logfiles": FileText,
  "/profile": User,
  "/institute": Building2,
  "/change-password": KeyRound,
  "/changepassword": KeyRound,
  "/student-portal": Sparkles,
};
export const BreadcrumbsHeader = ({
  title,
  subtitle,
  pageName,
  icon,
  onEmptyTable,
  onImportData,
  onExportData,
  actions,
  customLinks,
  hideBreadcrumbTrail = false,
}) => {
  const location = useLocation();
  const currentPath = location.pathname.toLowerCase();
  // Determine active page title dynamically
  const activeTitle =
    title ||
    pageName ||
    routeTitleMap[currentPath] ||
    currentPath
      .replace(/^\//, "")
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()) ||
    "Overview";
  // Determine active page subtitle dynamically
  const activeSubtitle =
    subtitle ||
    routeSubtitleMap[currentPath] ||
    `Manage, filter, and track all ${activeTitle.toLowerCase()} and system records.`;

  const IconComponent =
    icon ||
    routeIconMap[currentPath] ||
    (currentPath.includes("course") ? BookOpen :
     currentPath.includes("batch") ? Layers :
     currentPath.includes("class") ? Video :
     currentPath.includes("lesson") ? Video :
     currentPath.includes("material") ? FolderOpen :
     currentPath.includes("assignment") ? CheckSquare :
     currentPath.includes("quiz") ? HelpCircle :
     currentPath.includes("test") ? Trophy :
     currentPath.includes("student") ? Users :
     currentPath.includes("admission") ? UserCheck :
     currentPath.includes("fee") ? CreditCard :
     currentPath.includes("attendance") ? CalendarCheck :
     currentPath.includes("announcement") ? Megaphone :
     currentPath.includes("setting") ? Settings :
     currentPath.includes("profile") ? User :
     LayoutDashboard);

  return (
    <section className="lead-top-header">
      {/* Top Row: Title/Subtitle on Left, Breadcrumbs on Right */}
      <div className="lead-header-top-row">
        <div className="lead-header-text-col">
          <h1 className="lead-page-title">
            {IconComponent &&
              (React.isValidElement(IconComponent) ? (
                IconComponent
              ) : (
                React.createElement(IconComponent, {
                  size: 22,
                  className: "lead-page-title-icon",
                })
              ))}
            <span>{activeTitle}</span>
          </h1>
          <p className="lead-page-subtitle">{activeSubtitle}</p>
        </div>

        {hideBreadcrumbTrail ? (
          actions && <div className="lead-header-top-actions">{actions}</div>
        ) : (
          <ol className="breadcrumb lead-breadcrumb-list">
            <li>
              <Link to="/dashboard" className="lead-bc-brand">
                Pahal Design
              </Link>
            </li>

            {customLinks &&
              customLinks.map((item, idx) => (
                <li key={idx}>
                  {item.onClick ? (
                    <a onClick={item.onClick} className="lead-bc-link">
                      {item.label}
                    </a>
                  ) : item.url ? (
                    <Link to={item.url} className="lead-bc-link">
                      {item.label}
                    </Link>
                  ) : (
                    <span className="lead-bc-link">{item.label}</span>
                  )}
                </li>
              ))}

            {onEmptyTable && (
              <li>
                <a onClick={onEmptyTable} className="lead-bc-link">
                  Empty Table
                </a>
              </li>
            )}

            {onImportData && (
              <li>
                <a
                  onClick={onImportData}
                  className="lead-bc-export-btn"
                  style={{ backgroundColor: "#00a65a" }}
                >
                  <Upload size={11} /> Import
                </a>
              </li>
            )}

            {onExportData && (
              <li>
                <a
                  onClick={onExportData}
                  className="lead-bc-export-btn"
                  style={{ backgroundColor: "#00a65a" }}
                >
                  <Download size={11} /> Export Data
                </a>
              </li>
            )}

            <li>
              <span className="lead-bc-active">{activeTitle}</span>
            </li>
          </ol>
        )}
      </div>

      {/* Row 2: Structured Actions Bar */}
      {!hideBreadcrumbTrail && actions && (
        <div className="lead-header-actions-row">{actions}</div>
      )}
    </section>
  );
};
export default BreadcrumbsHeader;
