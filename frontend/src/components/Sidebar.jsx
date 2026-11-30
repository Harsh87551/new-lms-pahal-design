import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { crmAPI, lmsAPI } from "../services/api";
import { DEFAULT_LMS_HIERARCHY, DEFAULT_INACTIVE_SIDEBAR_ITEMS, hydrateHierarchy } from "../lib/consoleSettings";
import { isMenuItemPermitted } from "../utils/permissionUtils";
import "../pages/Dashboard.css";

// Map database tab_icon string, Lucide component, or page name to icons
const getMenuIcon = (iconClass, name) => {
  if (iconClass) {
    if (typeof iconClass === "function" || (typeof iconClass === "object" && iconClass !== null)) {
      if (React.isValidElement(iconClass)) {
        return iconClass;
      }
      const IconComponent = iconClass;
      return <IconComponent size={15} className="menu-icon" aria-hidden="true" style={{ width: "18px", flexShrink: 0, display: "inline-block" }} />;
    }
  }
  const lowerIcon = (iconClass || "").toLowerCase().trim();
  const lowerName = (name || "").toLowerCase().trim();
  let faClass = "";
  if (
    lowerIcon.includes("glyphicon-th-large") ||
    lowerIcon.includes("th-large") ||
    lowerName.includes("dashboard")
  ) {
    faClass = "fa fa-windows";
  } else if (
    lowerName.includes("resources") ||
    lowerIcon.includes("fa-hand-o-right") ||
    lowerName.includes("online class")
  ) {
    faClass = "fa fa-graduation-cap";
  } else if (
    lowerIcon.includes("fa-user-plus") ||
    lowerName.includes("add student") ||
    lowerName.includes("student") ||
    lowerName.includes("user access")
  ) {
    faClass = "fa fa-user-plus";
  } else if (
    lowerIcon.includes("fa-pie-chart") ||
    lowerName.includes("admission")
  ) {
    faClass = "fa fa-pie-chart";
  } else if (
    lowerIcon.includes("fa-inr") ||
    lowerIcon.includes("money") ||
    lowerName.includes("fee")
  ) {
    faClass = "fa fa-inr";
  } else if (
    lowerIcon.includes("fa-bar-chart") ||
    lowerName.includes("enquiry")
  ) {
    faClass = "fa fa-bar-chart";
  } else if (
    lowerIcon.includes("fa-line-chart") ||
    lowerName.includes("lead manager") ||
    lowerName.includes("report")
  ) {
    faClass = "fa fa-line-chart";
  } else if (
    lowerIcon.includes("fa-users") ||
    lowerName.includes("manage user") ||
    lowerName.includes("users")
  ) {
    faClass = "fa fa-users";
  } else if (
    lowerIcon.includes("fa-cog") ||
    lowerName.includes("setting") ||
    lowerName.includes("operational")
  ) {
    faClass = "fa fa-cog";
  } else if (lowerIcon.includes("fa-user") || lowerName.includes("profile")) {
    faClass = "fa fa-user";
  } else if (lowerIcon.includes("fa-key") || lowerName.includes("password")) {
    faClass = "fa fa-key";
  } else if (
    lowerIcon.includes("fa-sign-out") ||
    lowerName.includes("logout")
  ) {
    faClass = "fa fa-sign-out";
  } else if (
    lowerName.includes("centre") ||
    lowerName.includes("branch") ||
    lowerName.includes("college")
  ) {
    faClass = "fa fa-building";
  } else if (lowerName.includes("question") || lowerName.includes("download")) {
    faClass = "fa fa-download";
  } else if (
    lowerName.includes("work with us") ||
    lowerName.includes("partner with us")
  ) {
    faClass = "fa fa-handshake-o";
  } else if (lowerName.includes("scholarship")) {
    faClass = "fa fa-book";
  } else if (lowerName.includes("contact")) {
    faClass = "fa fa-phone";
  } else if (
    lowerName.includes("subject") ||
    lowerName.includes("module")
  ) {
    faClass = "fa fa-cubes";
  } else if (
    lowerName.includes("lesson") ||
    lowerName.includes("video") ||
    lowerName.includes("lecture")
  ) {
    faClass = "fa fa-play-circle";
  } else if (
    lowerName.includes("material") ||
    lowerName.includes("note") ||
    lowerName.includes("syllabus")
  ) {
    faClass = "fa fa-file-text-o";
  } else if (
    lowerName.includes("assignment") ||
    lowerName.includes("homework") ||
    lowerName.includes("submission")
  ) {
    faClass = "fa fa-tasks";
  } else if (
    lowerName.includes("quiz") ||
    lowerName.includes("test") ||
    lowerName.includes("exam")
  ) {
    faClass = "fa fa-check-square-o";
  } else if (
    lowerName.includes("result") ||
    lowerName.includes("rank")
  ) {
    faClass = "fa fa-trophy";
  } else if (lowerName.includes("attendance")) {
    faClass = "fa fa-calendar-check-o";
  } else if (
    lowerName.includes("announcement") ||
    lowerName.includes("notice")
  ) {
    faClass = "fa fa-bullhorn";
  } else if (lowerIcon) {
    faClass =
      lowerIcon.startsWith("fa") || lowerIcon.startsWith("glyphicon")
        ? lowerIcon
        : `fa ${lowerIcon}`;
  } else {
    faClass = "fa fa-circle-o";
  }
  return <i className={`${faClass} menu-icon`} aria-hidden="true" />;
};

// Route resolver: maps page_url to clean React Router paths
export const resolveRoute = (url, name) => {
  if (!url || url === "#") return "#";
  const rawClean = url.trim().toLowerCase();
  const clean = rawClean.replace(/^\/+/, "");
  const lowerName = (name || "").trim().toLowerCase();

  if (clean === "logout" || lowerName === "logout") return "logout";
  if (clean === "admin-dashboard" || clean === "dashboard" || lowerName === "dashboard" || lowerName === "admin dashboard") return "/dashboard";
  if (clean === "user-dashboard" || lowerName === "user dashboard" || lowerName.includes("faculty / user dashboard")) return "/user-dashboard";

  // 1. Direct/clean path matching takes priority
  if (
    clean === "add-student" ||
    clean === "addstudents" ||
    clean === "addstudent" ||
    clean === "new-student" ||
    clean === "new-admission"
  ) {
    return "/add-student";
  }
  if (clean === "students" || clean === "student-directory") return "/students";
  if (
    clean === "admissions" ||
    clean === "admission" ||
    clean === "admission-details" ||
    clean === "course-admissions" ||
    clean === "general-admission" ||
    clean === "coursewise-admission"
  ) {
    return "/admissions";
  }
  if (clean === "attendance") return "/attendance";
  if (clean === "courses" || clean === "course" || clean === "course-details") return "/courses";
  if (clean === "subjects") return "/subjects";
  if (clean === "batches" || clean === "batch" || clean === "batch-details" || clean === "batchdetails") return "/batches";
  if (clean === "classes" || clean === "online-classes") return "/classes";
  if (clean === "lessons") return "/lessons";
  if (clean === "materials") return "/materials";
  if (clean === "assignments") return "/assignments";
  if (clean === "submissions") return "/submissions";
  if (
    clean === "test-series" ||
    clean === "testseries" ||
    clean === "tests" ||
    clean === "online-test-series" ||
    clean === "mock-tests" ||
    clean === "test-frontend"
  ) {
    return "/test-series";
  }
  if (clean === "question-bank" || clean === "questionbank" || clean === "questionbank_testseries") return "/question-bank";
  if (clean === "quizzes") return "/quizzes";
  if (clean === "scholarship-test" || clean === "scholarship_test" || clean === "scholarshiptest") return "/scholarship-test";
  if (clean === "test-reports" || clean === "testreport" || clean === "test-results" || clean === "results") return "/test-reports";
  if (clean === "received-fee" || clean === "received-fees") return "/received-fee";
  if (clean === "outstanding-fee" || clean === "outstanding-fees") return "/outstanding-fee";
  if (clean === "fees") return "/fees";
  if (clean === "announcements" || clean === "notice-board") return "/announcements";
  if (clean === "performance-report" || clean === "performance_report" || clean === "performancereport") return "/performance-report";
  if (clean === "centre-details" || clean === "college-details" || clean === "branches") return "/centre-details";
  if (clean === "page-structure-lms" || clean === "page-structure" || clean === "page_structure") return "/page-structure-lms";
  if (clean === "icon-menu" || clean === "icon_menu" || clean === "menu-icon") return "/icon-menu";
  if (clean === "user-access" || clean === "hrmembers") return "/user-access";
  if (clean === "website-settings") return "/website-settings";
  if (clean === "hidden-items" || clean === "hidden_items" || clean === "hiddenitems") return "/hidden-items";
  if (clean === "settings" || clean.startsWith("settings?")) return `/${clean}`;
  if (clean === "user-log-file" || clean === "logfiles") return "/user-log-file";
  if (clean === "profile") return "/profile";
  if (clean === "institute") return "/institute";
  if (clean === "change-password") return "/change-password";

  // CRM & Leads direct routes
  if (clean === "enquiries" || clean === "enquiry-details" || clean === "enquiry") return "/enquiry-details";
  if (clean === "lead-manager" || clean === "lead-details" || clean === "leads" || clean === "leads-manager") return "/lead-details";
  if (clean === "college-leads" || clean === "college-lead" || clean === "college-lead-manager") return "/college-leads";
  if (clean === "download-question-lead" || clean === "download-question-leads" || clean === "download_question_lead") return "/download-question-lead";
  if (clean === "work-with-us" || clean === "work_with_us" || clean === "workwithus") return "/work-with-us";
  if (clean === "interest-form" || clean === "interest_form" || clean === "interestform") return "/interest-form";
  if (clean === "partner-with-us" || clean === "partner_with_us" || clean === "partnerwithus") return "/partner-with-us";
  if (clean === "contact-us" || clean === "contact_us" || clean === "contactus" || clean === "contact-for-query") return "/contact-us";
  if (clean === "integration" || clean === "lead-integration" || clean === "lead_integration" || clean === "leadintegration") return "/integration";
  if (clean === "lead-source" || clean === "leadsource") return "/settings?tab=lead-source";
  if (clean === "lead-status" || clean === "leadstatus") return "/settings?tab=lead-status";
  if (clean === "lead-sub-stage" || clean === "lead_sub_stage" || clean === "leadsubstage") return "/settings?tab=lead-sub-stage";

  // 2. Semantic name & keyword fallback matching
  // Students & Enrolment
  if (
    lowerName.includes("new student") ||
    lowerName.includes("add student") ||
    lowerName.includes("enrol")
  ) {
    return "/add-student";
  }
  if (lowerName.includes("admission")) return "/admissions";
  if (lowerName.includes("attendance")) return "/attendance";
  if (lowerName.includes("student")) return "/students";

  // Fees
  if (lowerName.includes("received")) return "/received-fee";
  if (lowerName.includes("outstanding")) return "/outstanding-fee";
  if (lowerName.includes("fee")) return "/fees";

  // Academics & Courses
  if (lowerName.includes("subject") || lowerName.includes("module")) return "/subjects";
  if (lowerName.includes("batch")) return "/batches";
  if (lowerName.includes("course")) return "/courses";
  if (lowerName.includes("class") || lowerName.includes("lecture")) return "/classes";
  if (lowerName.includes("lesson") || lowerName.includes("video")) return "/lessons";
  if (lowerName.includes("material") || lowerName.includes("notes") || lowerName.includes("syllabus")) return "/materials";

  // Exams & Tests
  if (lowerName.includes("homework") || lowerName === "assignments") return "/assignments";
  if (lowerName.includes("submission") || lowerName.includes("grading")) return "/submissions";
  if (lowerName.includes("scholarship")) return "/scholarship-test";
  if (lowerName.includes("question bank")) return "/question-bank";
  if (lowerName.includes("test series") || lowerName.includes("mock test")) return "/test-series";
  if (lowerName.includes("quiz")) return "/quizzes";
  if (lowerName.includes("test result") || lowerName.includes("ranking") || lowerName.includes("report") && !lowerName.includes("performance")) return "/test-reports";

  // Communication & Reports
  if (lowerName.includes("notice") || lowerName.includes("announcement")) return "/announcements";
  if (lowerName.includes("performance")) return "/performance-report";
  if (lowerName.includes("centre") || lowerName.includes("campus") || lowerName.includes("branch")) return "/centre-details";

  // Administration
  if (lowerName.includes("page structure")) return "/page-structure-lms";
  if (lowerName.includes("menu icon")) return "/icon-menu";
  if (lowerName.includes("user access") || lowerName.includes("roles")) return "/user-access";
  if (lowerName.includes("website")) return "/website-settings";
  if (lowerName.includes("hidden item") || lowerName.includes("hide / unhide")) return "/hidden-items";
  if (lowerName.includes("operational") || lowerName === "settings") return "/settings";
  if (lowerName.includes("log")) return "/user-log-file";
  if (lowerName.includes("profile")) return "/profile";
  if (lowerName.includes("password")) return "/change-password";

  // CRM & Leads
  if (lowerName.includes("lead sub stage") || lowerName.includes("sub stage")) return "/settings?tab=lead-sub-stage";
  if (lowerName.includes("lead source")) return "/settings?tab=lead-source";
  if (lowerName.includes("lead status")) return "/settings?tab=lead-status";
  if (lowerName.includes("enquiry")) return "/enquiry-details";
  if (lowerName === "manage lead" || (lowerName.includes("lead") && !lowerName.includes("college") && !lowerName.includes("download") && !lowerName.includes("source") && !lowerName.includes("status") && !lowerName.includes("stage") && !lowerName.includes("integration"))) return "/lead-details";
  if (lowerName.includes("college lead")) return "/college-leads";
  if (lowerName.includes("download question")) return "/download-question-lead";
  if (lowerName.includes("work with us")) return "/work-with-us";
  if (lowerName.includes("interested in form") || lowerName.includes("interest form")) return "/interest-form";
  if (lowerName.includes("partner with us")) return "/partner-with-us";
  if (lowerName.includes("contact form") || lowerName.includes("contact us")) return "/contact-us";
  if (lowerName.includes("lead integration") || lowerName.includes("integration")) return "/integration";

  return `/${clean}`;
};

export const DEFAULT_LMS_SIDEBAR_MENU = [
  {
    id: 1,
    name: "Dashboard",
    url: "/dashboard",
    icon: "glyphicon glyphicon-th-large",
    sort: "1.00",
    category: 1,
    isSection: false,
    submenus: [
      { id: 101, name: "Admin Dashboard", url: "/admin-dashboard", icon: "fa fa-circle-o", sort: "1.01" },
      { id: 102, name: "Faculty / User Dashboard", url: "/user-dashboard", icon: "fa fa-circle-o", sort: "1.02" },
    ],
  },
  {
    id: 150,
    name: "CRM & LEAD MANAGEMENT",
    url: "#",
    icon: "fa fa-line-chart",
    sort: "1.50",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 170,
    name: "CRM & Lead Management",
    url: "#",
    icon: "fa fa-line-chart",
    sort: "1.70",
    category: 1,
    isSection: false,
    submenus: [
      { id: 160, name: "Enquiry Details", url: "/enquiry-details", icon: "fa fa-circle-o", sort: "1.60" },
      { id: 171, name: "Manage Lead", url: "/lead-details", icon: "fa fa-circle-o", sort: "1.71" },
      { id: 172, name: "College Lead", url: "/college-leads", icon: "fa fa-circle-o", sort: "1.72" },
      { id: 173, name: "Download Question Lead", url: "/download-question-lead", icon: "fa fa-circle-o", sort: "1.73" },
      { id: 174, name: "Work with Us", url: "/work-with-us", icon: "fa fa-circle-o", sort: "1.74" },
      { id: 175, name: "Interested in form", url: "/interest-form", icon: "fa fa-circle-o", sort: "1.75" },
      { id: 176, name: "Partner with Us", url: "/partner-with-us", icon: "fa fa-circle-o", sort: "1.76" },
      { id: 177, name: "Scholarship Test", url: "/scholarship-test", icon: "fa fa-circle-o", sort: "1.77" },
      { id: 178, name: "Contact Form Query", url: "/contact-us", icon: "fa fa-circle-o", sort: "1.78" },
      { id: 179, name: "Lead Integration", url: "/integration", icon: "fa fa-circle-o", sort: "1.79" },
      { id: 181, name: "Staff & User Access", url: "/user-access", icon: "fa fa-circle-o", sort: "1.81" },
      { id: 191, name: "Lead Source", url: "/settings?tab=lead-source", icon: "fa fa-circle-o", sort: "1.91" },
      { id: 192, name: "Lead Status", url: "/settings?tab=lead-status", icon: "fa fa-circle-o", sort: "1.92" },
      { id: 193, name: "Lead Sub Stage", url: "/settings?tab=lead-sub-stage", icon: "fa fa-circle-o", sort: "1.93" },
      { id: 194, name: "Centre Details", url: "/settings?tab=branches", icon: "fa fa-circle-o", sort: "1.94" },
      { id: 195, name: "Course Details", url: "/settings?tab=courses", icon: "fa fa-circle-o", sort: "1.95" },
      { id: 197, name: "Website Settings", url: "/settings?tab=website-settings", icon: "fa fa-circle-o", sort: "1.97" },
    ],
  },
  {
    id: 410,
    name: "Student Management",
    url: "#",
    icon: "fa fa-user-plus",
    sort: "1.98",
    category: 1,
    isSection: false,
    submenus: [
      { id: 411, name: "Student Details", url: "/students", icon: "fa fa-circle-o", sort: "1.981" },
      { id: 413, name: "Admission Details", url: "/admissions", icon: "fa fa-id-card-o", sort: "1.9815" },
      { id: 412, name: "New Student Enrolment", url: "/add-student", icon: "fa fa-circle-o", sort: "1.982" },
      { id: 414, name: "Daily Attendance", url: "/attendance", icon: "fa fa-circle-o", sort: "1.983" },
    ],
  },
  {
    id: 200,
    name: "ACADEMIC & COURSE MANAGEMENT",
    url: "#",
    icon: "fa fa-book",
    sort: "2.00",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 210,
    name: "Course Management",
    url: "#",
    icon: "fa fa-graduation-cap",
    sort: "2.10",
    category: 1,
    isSection: false,
    submenus: [
      { id: 211, name: "Courses", url: "/courses", icon: "fa fa-circle-o", sort: "2.11" },
      { id: 213, name: "Batches", url: "/batches", icon: "fa fa-circle-o", sort: "2.13" },
    ],
  },
  {
    id: 220,
    name: "Online Classroom",
    url: "#",
    icon: "fa fa-video-camera",
    sort: "2.20",
    category: 1,
    isSection: false,
    submenus: [
      { id: 221, name: "Live Online Classes", url: "/classes", icon: "fa fa-desktop", sort: "2.21" },
      { id: 224, name: "Live Class Students", url: "/students-live", icon: "fa fa-users", sort: "2.24" },
      { id: 225, name: "Classroom Schedules & AI", url: "/addclasses", icon: "fa fa-calendar-check-o", sort: "2.25" },
      { id: 222, name: "Recorded Video Lectures", url: "/lessons", icon: "fa fa-play-circle", sort: "2.22" },
      { id: 223, name: "Study Materials & Notes", url: "/materials", icon: "fa fa-file-text-o", sort: "2.23" },
    ],
  },
  {
    id: 300,
    name: "EXAMS & ASSESSMENTS",
    url: "#",
    icon: "fa fa-check-square-o",
    sort: "3.00",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 310,
    name: "Assignments & Homework",
    url: "#",
    icon: "fa fa-tasks",
    sort: "3.10",
    category: 1,
    isSection: false,
    submenus: [
      { id: 311, name: "All Assignments", url: "/assignments", icon: "fa fa-list-alt", sort: "3.11" },
      { id: 312, name: "Student Submissions & Grading", url: "/submissions", icon: "fa fa-check-square-o", sort: "3.12" },
    ],
  },
  {
    id: 320,
    name: "Quizzes & Online Tests",
    url: "#",
    icon: "fa fa-trophy",
    sort: "3.20",
    category: 1,
    isSection: false,
    submenus: [
      { id: 321, name: "Online Test Series", url: "/test-series", icon: "fa fa-trophy", sort: "3.21" },
      { id: 322, name: "Question Bank", url: "/question-bank", icon: "fa fa-question-circle", sort: "3.22" },
      { id: 323, name: "Quizzes & Mock Tests", url: "/quizzes", icon: "fa fa-clock-o", sort: "3.23" },
      { id: 324, name: "Test Results & Reports", url: "/test-reports", icon: "fa fa-bar-chart", sort: "3.24" },
      { id: 325, name: "Scholarship Entrance Exam", url: "/scholarship-test", icon: "fa fa-star", sort: "3.25" },
    ],
  },
  {
    id: 500,
    name: "FEES & ACCOUNTS",
    url: "#",
    icon: "fa fa-inr",
    sort: "5.00",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 510,
    name: "Fee Management",
    url: "#",
    icon: "fa fa-inr",
    sort: "5.10",
    category: 1,
    isSection: false,
    submenus: [
      { id: 511, name: "Received Fee Payments", url: "/received-fee", icon: "fa fa-money", sort: "5.11" },
      { id: 512, name: "Outstanding Fee Dues", url: "/outstanding-fee", icon: "fa fa-exclamation-circle", sort: "5.12" },
    ],
  },
  {
    id: 600,
    name: "COMMUNICATION & REPORTS",
    url: "#",
    icon: "fa fa-bullhorn",
    sort: "6.00",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 610,
    name: "Notice & Announcements",
    url: "/announcements",
    icon: "fa fa-bullhorn",
    sort: "6.10",
    category: 1,
    isSection: false,
    submenus: [],
  },
  {
    id: 620,
    name: "Centre & Campus Directory",
    url: "/centre-details",
    icon: "fa fa-building-o",
    sort: "6.20",
    category: 1,
    isSection: false,
    submenus: [],
  },
  {
    id: 630,
    name: "Academic Performance Report",
    url: "/performance-report",
    icon: "fa fa-line-chart",
    sort: "6.30",
    category: 1,
    isSection: false,
    submenus: [],
  },
  {
    id: 700,
    name: "SYSTEM & WEB ADMIN CONTROL",
    url: "#",
    icon: "fa fa-cogs",
    sort: "7.00",
    category: 2,
    isSection: true,
    submenus: [],
  },
  {
    id: 710,
    name: "Administration & Settings",
    url: "#",
    icon: "fa fa-cogs",
    sort: "7.10",
    category: 1,
    isSection: false,
    submenus: [
      { id: 711, name: "LMS Page Structure", url: "/page-structure-lms", icon: "fa fa-sitemap", sort: "7.11" },
      { id: 712, name: "Website Settings", url: "/website-settings", icon: "fa fa-globe", sort: "7.12" },
      { id: 713, name: "Staff Access & Permissions", url: "/user-access", icon: "fa fa-shield", sort: "7.13" },
      { id: 714, name: "Menu Icons Upload", url: "/icon-menu", icon: "fa fa-picture-o", sort: "7.14" },
      { id: 715, name: "User Activity Logs", url: "/user-log-file", icon: "fa fa-file-code-o", sort: "7.15" },
      { id: 716, name: "Super Admin Institute Profile", url: "/institute", icon: "fa fa-institution", sort: "7.16" },
      { id: 717, name: "Hidden Items Console", url: "/hidden-items", icon: "fa fa-trash", sort: "7.17" },
    ],
  },
  {
    id: 800,
    name: "My Profile",
    url: "/profile",
    icon: "fa fa-user",
    sort: "8.00",
    category: 1,
    isSection: false,
    submenus: [],
  },
  {
    id: 810,
    name: "Change Password",
    url: "/change-password",
    icon: "fa fa-key",
    sort: "8.10",
    category: 1,
    isSection: false,
    submenus: [],
  },
  {
    id: 820,
    name: "Logout",
    url: "logout",
    icon: "fa fa-sign-out",
    sort: "8.20",
    category: 1,
    isSection: false,
    submenus: [],
  },
];

const Sidebar = ({
  open,
  pinned = false,
  isMobile = false,
  onMouseEnter,
  onMouseLeave,
  onClose,
}) => {
  const { user, logout, isImpersonating } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const userName = user?.name || "User";
  const userPic = user?.pic || "";
  const designation =
    user?.designation ||
    (Number(user?.admin) === 1 ? "Web Admin" : "Counselor");
  const [menus, setMenus] = useState(DEFAULT_LMS_SIDEBAR_MENU);
  const [openSubmenus, setOpenSubmenus] = useState({});

  // Clear any legacy shrunk sections state so sections never shrink
  useEffect(() => {
    try {
      localStorage.removeItem("pahal_shrunk_sections");
    } catch {
      // ignore
    }
  }, []);

  // Fetch dynamic menu from backend
  const fetchMenu = useCallback(async () => {
    try {
      let menuList = null;

      // 1. First try dedicated LMS sidebar menu endpoint
      try {
        const lmsRes = await lmsAPI.getLmsSidebarMenu(user?.id);
        if (lmsRes.data?.success && Array.isArray(lmsRes.data.menu) && lmsRes.data.menu.length > 0) {
          menuList = lmsRes.data.menu;
        }
      } catch (e) {
        // fallback
      }

      // 2. If dedicated LMS menu was empty or error, fallback directly to DEFAULT_LMS_SIDEBAR_MENU
      if (!menuList || menuList.length === 0) {
        menuList = DEFAULT_LMS_SIDEBAR_MENU;
      }


      // 3. Filter out legacy CRM entries and removed admission pages
      if (Array.isArray(menuList)) {
        menuList = menuList

          .map((m) => {
            if (!m.submenus) return m;
            return {
              ...m,
              submenus: m.submenus.filter((sub) => {
                const lowerName = (sub.name || "").toLowerCase();
                const lowerUrl = (sub.url || "").toLowerCase();
                if (lowerUrl.includes("admission") || lowerName.includes("admission")) {
                  return true;
                }
                return true;
              }),
            };
          });
      }

      // 4. Check if we have authentic LMS items; if not, use DEFAULT_LMS_SIDEBAR_MENU
      const hasLmsItems =
        Array.isArray(menuList) &&
        menuList.some((m) => {
          const n = (m.name || "").toLowerCase();
          const u = (m.url || "").toLowerCase();
          return (
            n.includes("academic") ||
            n.includes("course") ||
            n.includes("subject") ||
            n.includes("batch") ||
            n.includes("class") ||
            n.includes("digital") ||
            n.includes("lesson") ||
            n.includes("material") ||
            n.includes("assignment") ||
            n.includes("quiz") ||
            n.includes("test series") ||
            n.includes("attendance") ||
            n.includes("fee") ||
            n.includes("announcement") ||
            u.includes("courses") ||
            u.includes("subjects") ||
            u.includes("batches") ||
            u.includes("test-series") ||
            u.includes("assignments") ||
            u.includes("quizzes")
          );
        });

      if (!hasLmsItems || !menuList || menuList.length === 0) {
        menuList = DEFAULT_LMS_SIDEBAR_MENU;
      }

      // 5. Admin permission handling
      const isAdmin =
        !isImpersonating &&
        (Number(user?.id) === 1 ||
          Number(user?.admin) === 1 ||
          (user?.role || "").toLowerCase().includes("admin") ||
          (user?.type || "").toLowerCase().includes("admin") ||
          (user?.designation || "").toLowerCase().includes("admin"));

      if (!isAdmin) {
        menuList = menuList
          .filter((m) => {
            const lowerName = (m.name || "").toLowerCase();
            const lowerUrl = (m.url || "").toLowerCase();
            return (
              !lowerName.includes("page structure") &&
              !lowerName.includes("menu icon") &&
              !lowerUrl.includes("page_structure") &&
              !lowerUrl.includes("page-structure") &&
              !lowerUrl.includes("icon-menu")
            );
          })
          .map((m) => {
            if (!m.submenus) return m;
            return {
              ...m,
              submenus: m.submenus.filter((sub) => {
                const lowerName = (sub.name || "").toLowerCase();
                const lowerUrl = (sub.url || "").toLowerCase();
                return (
                  !lowerName.includes("page structure") &&
                  !lowerName.includes("menu icon") &&
                  !lowerUrl.includes("page_structure") &&
                  !lowerUrl.includes("page-structure") &&
                  !lowerUrl.includes("icon-menu")
                );
              }),
            };
          });
      }

      setMenus(menuList);
    } catch (e) {
      console.warn("Using default LMS sidebar menu:", e);
      setMenus(DEFAULT_LMS_SIDEBAR_MENU);
    }
  }, [user?.id, user?.admin, user?.role, user?.type, user?.designation, isImpersonating]);

  // Track console navigation order and inactive items for real-time reactivity
  const [consoleOrder, setConsoleOrder] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    // 1. Initial fetch from API if not cached or on boot
    lmsAPI
      .getConsoleNavigationOrder()
      .then((res) => {
        if (res.data?.success && res.data.order) {
          const remoteOrder = res.data.order;
          if (!Array.isArray(remoteOrder.hierarchy) || remoteOrder.hierarchy.length === 0) {
            try {
              const savedH = localStorage.getItem("console_nav_hierarchy");
              if (savedH) {
                const parsed = JSON.parse(savedH);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  remoteOrder.hierarchy = parsed;
                }
              }
            } catch { }
          }
          setConsoleOrder(remoteOrder);
          try {
            localStorage.setItem("console_nav_order", JSON.stringify(remoteOrder));
          } catch { }
        }
      })
      .catch(() => { });

    // 2. Listen to custom event and storage updates from Page Structure page
    const handleOrderUpdate = (e) => {
      if (e?.detail) {
        setConsoleOrder(e.detail);
      } else {
        try {
          const saved = localStorage.getItem("console_nav_order");
          if (saved) setConsoleOrder(JSON.parse(saved));
        } catch { }
      }
    };

    window.addEventListener("console-nav-order-updated", handleOrderUpdate);
    window.addEventListener("storage", handleOrderUpdate);
    return () => {
      window.removeEventListener("console-nav-order-updated", handleOrderUpdate);
      window.removeEventListener("storage", handleOrderUpdate);
    };
  }, []);

  useEffect(() => {
    fetchMenu();
    // Listen to custom refreshSidebar and nav update events (triggered when page structure changes)
    const handleRefresh = () => fetchMenu();
    window.addEventListener("refreshSidebar", handleRefresh);
    window.addEventListener("console-nav-order-updated", handleRefresh);
    return () => {
      window.removeEventListener("refreshSidebar", handleRefresh);
      window.removeEventListener("console-nav-order-updated", handleRefresh);
    };
  }, [fetchMenu]);

  // Map section name to console order section key
  const getSectionKey = (name = "") => {
    const upper = name.toUpperCase();
    if (upper.includes("CRM") || upper.includes("LEAD") || upper.includes("ENQUIRY")) return "section:crm";
    if (upper.includes("ACADEMIC") || upper.includes("COURSE")) return "section:academic";
    if (upper.includes("EXAM") || upper.includes("ASSESSMENT")) return "section:exams";
    if (upper.includes("STUDENT") || upper.includes("ADMISSION")) return "section:students";
    if (upper.includes("FEE") || upper.includes("ACCOUNT")) return "section:fees";
    if (upper.includes("COMMUNICATION") || upper.includes("REPORT")) return "section:communication";
    if (upper.includes("SYSTEM") || upper.includes("ADMIN") || upper.includes("CONTROL")) return "section:admin";
    return "";
  };

  // Check if a main menu or any of its children is currently active
  const isMenuPathActive = useCallback(
    (menu) => {
      const route = resolveRoute(menu.url, menu.name);
      const currentPath = location.pathname;
      if (
        route !== "#" &&
        (currentPath === route ||
          (route !== "/" && currentPath.startsWith(route)))
      ) {
        return true;
      }
      if (
        menu.name.toLowerCase() === "dashboard" &&
        (currentPath === "/dashboard" ||
          currentPath === "/user-dashboard" ||
          currentPath === "/")
      ) {
        return true;
      }
      if (menu.submenus && menu.submenus.length > 0) {
        return menu.submenus.some((sub) => {
          const subRoute = resolveRoute(sub.url, sub.name);
          return (
            subRoute !== "#" &&
            (currentPath === subRoute || currentPath.startsWith(subRoute))
          );
        });
      }
      return false;
    },
    [location.pathname]
  );

  // Derive active hierarchy from consoleOrder, localStorage, or factory defaults
  const activeHierarchy = useMemo(() => {
    if (Array.isArray(consoleOrder?.hierarchy) && consoleOrder.hierarchy.length > 0) {
      return hydrateHierarchy(consoleOrder.hierarchy, consoleOrder.deletedSectionIds);
    }
    try {
      const savedH = localStorage.getItem("console_nav_hierarchy");
      if (savedH) {
        const parsed = JSON.parse(savedH);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return hydrateHierarchy(parsed);
        }
      }
      const savedO = localStorage.getItem("console_nav_order");
      if (savedO) {
        const parsedO = JSON.parse(savedO);
        if (Array.isArray(parsedO?.hierarchy) && parsedO.hierarchy.length > 0) {
          return hydrateHierarchy(parsedO.hierarchy, parsedO.deletedSectionIds);
        }
      }
    } catch { }
    return DEFAULT_LMS_HIERARCHY;
  }, [consoleOrder]);

  // Group hierarchy into standalone top items (Dashboard) and structured sections with dynamic order & inactive filter
  const { topStandaloneItems, groupedSections } = useMemo(() => {
    const topItems = [];
    const sections = [];

    const inactiveSidebarList = Array.isArray(consoleOrder?.inactiveSidebarItems)
      ? consoleOrder.inactiveSidebarItems
      : (Array.isArray(consoleOrder?.inactiveItems)
        ? consoleOrder.inactiveItems.filter(
          (item) => typeof item === "string" && !item.startsWith("settings:")
        )
        : DEFAULT_INACTIVE_SIDEBAR_ITEMS);
    const inactiveSet = new Set(inactiveSidebarList);
    inactiveSet.delete("section:crm");

    // Admin permission check
    const isAdmin =
      !isImpersonating &&
      (Number(user?.id) === 1 ||
        Number(user?.admin) === 1 ||
        (user?.role || "").toLowerCase().includes("admin") ||
        (user?.type || "").toLowerCase().includes("admin") ||
        (user?.designation || "").toLowerCase().includes("admin") ||
        (user?.role || "").toLowerCase().includes("super") ||
        (user?.type || "").toLowerCase().includes("super") ||
        (user?.designation || "").toLowerCase().includes("super"));

    activeHierarchy.forEach((sec, secIdx) => {
      // 1. Skip inactive section
      if (inactiveSet.has(sec.id)) return;

      const visibleMenus = [];

      (sec.mainMenus || []).forEach((main, mIdx) => {
        // Skip inactive main menu
        if (inactiveSet.has(main.id) || (main.url && inactiveSet.has(main.url))) return;

        // Process submenus
        let visibleSubs = [];
        if (main.submenus && main.submenus.length > 0) {
          visibleSubs = main.submenus.filter((sub) => {
            const subRoute = resolveRoute(sub.url, sub.name);
            const lowerRoute = (subRoute || "").toLowerCase();
            const lowerUrl = (sub.url || "").toLowerCase();
            const lowerId = (sub.id || "").toLowerCase();
            const lowerSubName = (sub.name || "").toLowerCase();
            if (
              inactiveSet.has(subRoute) ||
              inactiveSet.has(sub.url) ||
              inactiveSet.has(sub.id)
            ) {
              return false;
            }
            if (!isAdmin) {
              const lower = (subRoute || "").toLowerCase();
              if (
                lower.includes("page-structure") ||
                lower.includes("page_structure") ||
                lower.includes("website-setting") ||
                lower.includes("icon-menu")
              ) {
                return false;
              }
              // Role-based permission check: filter out unauthorized submenus
              if (!isMenuItemPermitted(sub, user, isImpersonating)) {
                return false;
              }
            }
            return true;
          });
        }

        if (!isAdmin && main.url) {
          const lower = main.url.toLowerCase();
          if (
            lower.includes("page-structure") ||
            lower.includes("page_structure") ||
            lower.includes("website-setting") ||
            lower.includes("icon-menu")
          ) {
            return;
          }
          if (visibleSubs.length === 0 && main.url !== "#" && !isMenuItemPermitted(main, user, isImpersonating)) {
            return;
          }
        }

        // Keep menu if it has visible submenus or is a direct permitted link
        if (visibleSubs.length > 0 || (main.url && main.url !== "#" && (isAdmin || isMenuItemPermitted(main, user, isImpersonating)))) {
          visibleMenus.push({
            id: main.id || `menu-${secIdx}-${mIdx}`,
            name: main.name,
            url: main.url,
            icon: main.icon,
            submenus: visibleSubs,
          });
        }
      });

      if (sec.isStandalone) {
        visibleMenus.forEach((m) => {
          if (m.submenus && m.submenus.length > 0) {
            const permittedSubs = m.submenus.filter((sub) => {
              if (isAdmin) return true;
              return isMenuItemPermitted(sub, user, isImpersonating);
            });
            topItems.push({
              ...m,
              submenus: permittedSubs,
            });
          } else {
            topItems.push(m);
          }
        });
      } else if (visibleMenus.length > 0) {
        sections.push({
          id: sec.id || `section-${secIdx}`,
          name: sec.name,
          icon: sec.icon,
          isSection: true,
          items: visibleMenus,
        });
      }
    });

    return { topStandaloneItems: topItems, groupedSections: sections };
  }, [activeHierarchy, consoleOrder, user, isImpersonating]);

  // Flat list of all active menu tabs across standalone items and sections, omitting section headers
  const allActiveTabs = useMemo(() => {
    const tabs = [];
    const seen = new Set();
    const accountKeys = new Set(["/profile", "/change-password", "logout"]);
    const isAccountTab = (m) => {
      const idOrUrl = (m.id || m.url || "").toLowerCase();
      const nameLower = (m.name || "").toLowerCase();
      return (
        accountKeys.has(idOrUrl) ||
        accountKeys.has((m.url || "").toLowerCase()) ||
        nameLower === "my profile" ||
        nameLower === "change password" ||
        nameLower === "logout"
      );
    };
    const addTab = (m) => {
      const key = m.id || m.url || m.name;
      if (!seen.has(key)) {
        seen.add(key);
        tabs.push(m);
      }
    };
    topStandaloneItems.forEach((m) => {
      if (!isAccountTab(m)) addTab(m);
    });
    groupedSections.forEach((sec) => {
      (sec.items || []).forEach((m) => {
        if (!isAccountTab(m)) addTab(m);
      });
    });

    // Ensure bottom account tabs (My Profile, Change Password, Logout) are always pinned at bottom
    const bottomAccountTabs = [
      {
        id: "/profile",
        name: "My Profile",
        url: "/profile",
        icon: "fa fa-user",
        submenus: [],
      },
      {
        id: "/change-password",
        name: "Change Password",
        url: "/change-password",
        icon: "fa fa-key",
        submenus: [],
      },
      {
        id: "logout",
        name: "Logout",
        url: "logout",
        icon: "fa fa-sign-out",
        submenus: [],
      },
    ];
    bottomAccountTabs.forEach(addTab);

    return tabs;
  }, [topStandaloneItems, groupedSections]);

  // Automatically expand parent menu if current location matches any submenu
  useEffect(() => {
    const currentPath = location.pathname;
    const updated = {};
    activeHierarchy.forEach((sec) => {
      (sec.mainMenus || []).forEach((menu) => {
        const hasActiveSub = menu.submenus?.some((sub) => {
          const subRoute = resolveRoute(sub.url, sub.name);
          return (
            subRoute === currentPath ||
            (subRoute.includes("?") && currentPath + location.search === subRoute) ||
            (subRoute !== "#" && !subRoute.includes("?") && currentPath.startsWith(subRoute))
          );
        });
        if (
          hasActiveSub ||
          (menu.name?.toLowerCase() === "dashboard" &&
            (currentPath === "/dashboard" ||
              currentPath === "/user-dashboard" ||
              currentPath === "/"))
        ) {
          updated[menu.id] = true;
        }
      });
    });
    setOpenSubmenus((prev) => ({ ...prev, ...updated }));
  }, [location.pathname, activeHierarchy]);


  const toggleSubmenu = (menuId) => {
    setOpenSubmenus((prev) => ({
      [menuId]: !prev[menuId],
    }));
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // Render an individual menu item
  const renderMenuItem = (menu) => {
    const hasSub = Boolean(menu.submenus && menu.submenus.length > 0);
    const isSubOpen = Boolean(openSubmenus[menu.id]);
    const menuRoute = resolveRoute(menu.url, menu.name);
    const isActive = isMenuPathActive(menu);
    const isLogout =
      menuRoute === "logout" || menu.name.toLowerCase() === "logout";

    if (hasSub) {
      return (
        <div className="menu-group" key={menu.id}>
          <div
            className={`menu-item has-submenu ${isActive ? "active" : ""} ${isSubOpen ? "open" : ""}`}
            onClick={() => toggleSubmenu(menu.id)}
            title={menu.name}
            role="button"
            tabIndex={0}
          >
            <div className="menu-left">
              {getMenuIcon(menu.icon, menu.name)}
              {open && <span className="menu-label">{menu.name}</span>}
            </div>
            {open && (
              <span className={`submenu-caret ${isSubOpen ? "open" : ""}`}>
                <i
                  className="fa fa-angle-left"
                  aria-hidden="true"
                />
              </span>
            )}
          </div>

          {open && (
            <div className={`submenu-accordion-wrapper ${isSubOpen ? "is-open" : ""}`}>
              <div className="submenu-accordion-inner">
                <div className="submenu-list">
                  {menu.submenus.map((sub) => {
                    const subRoute = resolveRoute(sub.url, sub.name);
                    const isSubActive =
                      location.pathname === subRoute ||
                      (subRoute.includes("?") &&
                        location.pathname + location.search === subRoute);
                    return (
                      <Link
                        key={sub.id || sub.url}
                        to={subRoute}
                        className={`submenu-item ${isSubActive ? "active" : ""}`}
                        onClick={() => onClose && onClose()}
                        title={sub.name}
                      >
                        <i
                          className="fa fa-circle-o sub-bullet"
                          aria-hidden="true"
                        />
                        <span>{sub.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isLogout) {
      return (
        <div
          key={menu.id}
          className="menu-item"
          onClick={handleLogout}
          title="Logout"
          style={{ cursor: "pointer" }}
          role="button"
          tabIndex={0}
        >
          <div className="menu-left">
            {getMenuIcon(menu.icon, menu.name)}
            {open && <span className="menu-label">{menu.name}</span>}
          </div>
        </div>
      );
    }

    return (
      <Link
        key={menu.id}
        to={menuRoute}
        className={`menu-item ${isActive ? "active" : ""}`}
        onClick={() => onClose && onClose()}
        title={menu.name}
      >
        <div className="menu-left">
          {getMenuIcon(menu.icon, menu.name)}
          {open && <span className="menu-label">{menu.name}</span>}
        </div>
      </Link>
    );
  };

  return (
    <aside
      className={`sidebar ${open ? "expanded" : "collapsed"} ${pinned ? "pinned" : "floating"}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Mobile Drawer Header with Close Button (Visible on mobile only) */}
      {isMobile && (
        <div className="sidebar-mobile-header">
          <div className="sidebar-mobile-brand">
            <span className="sidebar-mobile-brand-title">PAHAL DESIGN LMS</span>
            <span className="sidebar-mobile-brand-subtitle">
              Learning Management System
            </span>
          </div>
          <button
            type="button"
            className="sidebar-mobile-close-btn"
            onClick={onClose}
            aria-label="Close menu drawer"
            title="Close drawer"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="sidebar-profile">
        <div
          className="avatar-circle"
          style={{
            backgroundColor: "#007bff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontWeight: 500,
            fontSize: "16px",
            overflow: "hidden",
            width: "34px",
            height: "34px",
            minWidth: "34px",
            minHeight: "34px",
            borderRadius: "50%",
            flexShrink: 0,
          }}
        >
          {userPic ? (
            <img
              src={userPic}
              alt={userName}
              className="avatar-img"
              style={{
                width: "34px",
                height: "34px",
                objectFit: "cover",
                display: "block",
                borderRadius: "50%",
              }}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          ) : (
            userName.charAt(0).toUpperCase()
          )}
        </div>
        {open && (
          <div className="profile-info">
            <h4 className="profile-name">{userName}</h4>
            <div className="profile-status">
              <span className="status-indicator-dot" />
              <span className="profile-designation">{designation}</span>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Menu - Flat list of all active tabs (Section headers hidden) */}
      <nav className="sidebar-menu">
        {allActiveTabs.map((menu) => renderMenuItem(menu))}
      </nav>
    </aside>
  );
};

export default Sidebar;
