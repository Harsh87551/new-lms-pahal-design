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
  SlidersHorizontal,
  FileQuestion,
  BarChart2,
} from "lucide-react";

export const DEFAULT_SIDEBAR_ORDER = [
  "/dashboard",
  "section:academic",
  "/courses",
  "/subjects",
  "/batches",
  "/classes",
  "/lessons",
  "/materials",
  "section:exams",
  "/assignments",
  "/submissions",
  "/test-series",
  "/question-bank",
  "/quizzes",
  "/test-reports",
  "/results",
  "/scholarship-test",
  "section:students",
  "/students",
  "/add-student",
  "/attendance",
  "section:fees",
  "/received-fee",
  "/outstanding-fee",
  "section:communication",
  "/announcements",
  "/centre-details",
  "/performance-report",
  "section:admin",
  "/page-structure-lms",
  "/website-settings",
  "/user-access",
  "/icon-menu",
  "/user-log-file",
  "/institute",
];

export const DEFAULT_SETTINGS_ORDER = [
  "/institute",
  "/website-settings",
  "/page-structure-lms",
  "/icon-menu",
  "/user-access",
  "/user-log-file",
  "/change-password",
];

export const SIDEBAR_ITEMS_META = {
  "/dashboard": {
    path: "/dashboard",
    title: "Dashboard",
    icon: LayoutDashboard,
    description: "Main LMS overview, key metrics, and activity summary",
  },
  "section:academic": {
    path: "section:academic",
    title: "ACADEMIC & COURSE MANAGEMENT",
    icon: BookOpen,
    isSection: true,
    description: "Academic courses, entrance modules, batches and digital classroom",
  },
  "/courses": {
    path: "/courses",
    title: "Course Directory",
    icon: BookOpen,
    permission: "academics:read",
    description: "Course curriculum, fee structures, and entrance streams",
  },
  "/subjects": {
    path: "/subjects",
    title: "Subjects & Modules",
    icon: Layers,
    permission: "academics:read",
    description: "Design entrance syllabi, core competencies, and curriculum modules",
  },
  "/batches": {
    path: "/batches",
    title: "Batches & Cohorts",
    icon: Users,
    permission: "academics:read",
    description: "Academic batches, faculty mentors, and classroom schedules",
  },
  "/classes": {
    path: "/classes",
    title: "Live Online Classes",
    icon: Video,
    permission: "classes:read",
    description: "Live Zoom classes, YouTube streaming, and schedule credentials",
  },
  "/lessons": {
    path: "/lessons",
    title: "Recorded Video Lectures",
    icon: Video,
    permission: "lessons:read",
    description: "Design masterclasses, 2D/3D studio demos, and recorded tutorials",
  },
  "/materials": {
    path: "/materials",
    title: "Study Materials & Notes",
    icon: FolderOpen,
    permission: "materials:read",
    description: "Course syllabus handouts, design eBooks, and previous year papers",
  },
  "section:exams": {
    path: "section:exams",
    title: "EXAMS & ASSESSMENTS",
    icon: CheckSquare,
    isSection: true,
    description: "Assignments, submissions, mock quizzes and entrance test series",
  },
  "/assignments": {
    path: "/assignments",
    title: "Assignments & Homework",
    icon: CheckSquare,
    permission: "assignments:read",
    description: "Sketching challenges, studio tasks, and portfolio critiques",
  },
  "/submissions": {
    path: "/submissions",
    title: "Student Submissions & Grading",
    icon: CheckSquare,
    permission: "assignments:read",
    description: "Student assignment reviews, submissions, and grading",
  },
  "/test-series": {
    path: "/test-series",
    title: "Online Test Series",
    icon: Trophy,
    permission: "tests:read",
    description: "Full-length mock entrance examinations and simulation tests",
  },
  "/question-bank": {
    path: "/question-bank",
    title: "Question Bank",
    icon: FileQuestion,
    permission: "tests:read",
    description: "Subject question banks, MCQ answer keys, and explanations",
  },
  "/quizzes": {
    path: "/quizzes",
    title: "Quizzes & Mock Tests",
    icon: HelpCircle,
    permission: "tests:read",
    description: "Timed entrance mock examinations and automated scorecards",
  },
  "/test-reports": {
    path: "/test-reports",
    title: "Test Results & Reports",
    icon: BarChart2,
    permission: "tests:read",
    description: "Student attempt logs, marks breakdown, and rank cards",
  },
  "/results": {
    path: "/results",
    title: "Test Results & Rankings",
    icon: Trophy,
    permission: "tests:read",
    description: "Automated test scorecards, student ranks, and performance analytics",
  },
  "/scholarship-test": {
    path: "/scholarship-test",
    title: "Scholarship Entrance Exam",
    icon: GraduationCap,
    permission: "scholarship:read",
    description: "Scholarship applicant leads, test scores, and discount authorizations",
  },
  "section:students": {
    path: "section:students",
    title: "STUDENTS & ADMISSIONS",
    icon: Users,
    isSection: true,
    description: "Student directory, admissions, course enrollment and attendance",
  },
  "/students": {
    path: "/students",
    title: "Student Directory",
    icon: Users,
    permission: "students:read",
    description: "Search, filter, manage admissions, and view complete student records",
  },
  "/add-student": {
    path: "/add-student",
    title: "New Student Enrolment",
    icon: UserPlus,
    permission: "students:manage",
    description: "Register and enroll a new student into the academy LMS database",
  },
  "/attendance": {
    path: "/attendance",
    title: "Daily Attendance Tracker",
    icon: CalendarCheck,
    permission: "attendance:read",
    description: "Record daily lecture, classroom studio, and mock examination attendance",
  },
  "section:fees": {
    path: "section:fees",
    title: "FEES & ACCOUNTS",
    icon: CreditCard,
    isSection: true,
    description: "Fee collections, payment receipts and outstanding fee recovery",
  },
  "/received-fee": {
    path: "/received-fee",
    title: "Received Fee Payments",
    icon: CreditCard,
    permission: "fees:read",
    description: "Comprehensive fee receipt tracking, revenue collection reports, and payment logs",
  },
  "/outstanding-fee": {
    path: "/outstanding-fee",
    title: "Outstanding Fee Dues",
    icon: AlertCircle,
    permission: "fees:read",
    description: "Real-time outstanding balance tracking and fee recovery management",
  },
  "section:communication": {
    path: "section:communication",
    title: "COMMUNICATION & REPORTS",
    icon: Megaphone,
    isSection: true,
    description: "Institutional announcements, campus directory and counselor reports",
  },
  "/announcements": {
    path: "/announcements",
    title: "Notice & Announcements",
    icon: Megaphone,
    permission: "announcements:read",
    description: "Broadcast examination date updates, studio project schedules, and alerts",
  },
  "/centre-details": {
    path: "/centre-details",
    title: "Centre & Campus Directory",
    icon: Building,
    permission: "centres:read",
    description: "Manage registered partner colleges, institutional contacts, and centers",
  },
  "/performance-report": {
    path: "/performance-report",
    title: "Academic Performance Report",
    icon: TrendingUp,
    permission: "reports:read",
    description: "Comprehensive analytics on center revenues, counselor conversions, and velocity",
  },
  "section:admin": {
    path: "section:admin",
    title: "SYSTEM & WEB ADMIN CONTROL",
    icon: ShieldCheck,
    isSection: true,
    description: "Page structure, website settings, staff permissions and audit logs",
  },
  "/page-structure-lms": {
    path: "/page-structure-lms",
    title: "LMS Page Structure",
    icon: ListTree,
    permission: "settings:manage",
    description: "Configure navigation menus, role permissions, and sidebar icon linkages",
  },
  "/website-settings": {
    path: "/website-settings",
    title: "Website Settings",
    icon: Globe,
    permission: "settings:manage",
    description: "Configure banners, notification tickers, home page sections, and website data",
  },
  "/user-access": {
    path: "/user-access",
    title: "Staff Access & Permissions",
    icon: ShieldCheck,
    permission: "users:manage",
    description: "Configure staff user accounts, role authorizations, and operational privileges",
  },
  "/icon-menu": {
    path: "/icon-menu",
    title: "Menu Icons Upload",
    icon: Sparkles,
    permission: "settings:manage",
    description: "Configure quick-access icon menus, shortcuts, and dashboard linkages",
  },
  "/user-log-file": {
    path: "/user-log-file",
    title: "User Activity Logs",
    icon: FileText,
    permission: "audit:read",
    description: "Track system user activity logs, login trails, and security audit events",
  },
  "/institute": {
    path: "/institute",
    title: "Super Admin Institute Profile",
    icon: Building2,
    permission: "settings:manage",
    description: "View and configure institutional accreditation, centers, and branch metadata",
  },
};

export const SETTINGS_ITEMS_META = {
  "/institute": {
    path: "/institute",
    title: "Super Admin Institute Profile",
    icon: Building2,
    permission: "settings:manage",
    description: "View and configure institutional accreditation, centers, and branch metadata",
  },
  "/website-settings": {
    path: "/website-settings",
    title: "Website Settings",
    icon: Globe,
    permission: "settings:manage",
    description: "Configure banners, notification tickers, home page sections, and website data",
  },
  "/page-structure-lms": {
    path: "/page-structure-lms",
    title: "LMS Page Structure",
    icon: ListTree,
    permission: "settings:manage",
    description: "Sidebar and header settings order configuration and page management",
  },
  "/icon-menu": {
    path: "/icon-menu",
    title: "Menu Icon Upload",
    icon: Sparkles,
    permission: "settings:manage",
    description: "Configure quick-access icon menus, shortcuts, and dashboard linkages",
  },
  "/user-access": {
    path: "/user-access",
    title: "Staff Access & Permissions",
    icon: ShieldCheck,
    permission: "users:manage",
    description: "Configure staff user accounts, role authorizations, and operational privileges",
  },
  "/user-log-file": {
    path: "/user-log-file",
    title: "User Activity Logs",
    icon: FileText,
    permission: "audit:read",
    description: "Track system user activity logs, login trails, and security audit events",
  },
  "/change-password": {
    path: "/change-password",
    title: "Change Password",
    icon: KeyRound,
    description: "Update your account security password and authentication credentials",
  },
};

export const DEFAULT_LMS_HIERARCHY = [
  {
    id: "group:dashboard",
    isStandalone: true,
    name: "Dashboard & Home",
    mainMenus: [
      {
        id: "/dashboard",
        name: "Dashboard",
        url: "/dashboard",
        icon: LayoutDashboard,
        description: "Main LMS overview, key metrics, and activity summary",
        submenus: [
          { id: "/dashboard", name: "Admin Dashboard", url: "/dashboard", icon: LayoutDashboard },
          { id: "/user-dashboard", name: "Faculty / User Dashboard", url: "/user-dashboard", icon: LayoutDashboard },
        ],
      },
    ],
  },
  {
    id: "section:academic",
    name: "ACADEMIC & COURSE MANAGEMENT",
    icon: BookOpen,
    description: "Academic courses, entrance modules, batches and digital classroom",
    mainMenus: [
      {
        id: "menu:courses",
        name: "Course Management",
        url: "#",
        icon: GraduationCap,
        description: "Course curriculum, fee structures, and entrance streams",
        submenus: [
          { id: "/courses", name: "Course Directory", url: "/courses", icon: BookOpen, permission: "academics:read", description: "Course curriculum, fee structures, and entrance streams" },
          { id: "/subjects", name: "Subjects & Modules", url: "/subjects", icon: Layers, permission: "academics:read", description: "Design entrance syllabi, core competencies, and curriculum modules" },
          { id: "/batches", name: "Batches & Cohorts", url: "/batches", icon: Users, permission: "academics:read", description: "Academic batches, faculty mentors, and classroom schedules" },
        ],
      },
      {
        id: "menu:classroom",
        name: "Digital Classroom",
        url: "#",
        icon: Video,
        description: "Live Zoom classes, YouTube streaming, and schedule credentials",
        submenus: [
          { id: "/classes", name: "Live Online Classes", url: "/classes", icon: Video, permission: "classes:read", description: "Live Zoom classes, YouTube streaming, and schedule credentials" },
          { id: "/lessons", name: "Recorded Video Lectures", url: "/lessons", icon: Video, permission: "lessons:read", description: "Design masterclasses, 2D/3D studio demos, and recorded tutorials" },
          { id: "/materials", name: "Study Materials & Notes", url: "/materials", icon: FolderOpen, permission: "materials:read", description: "Course syllabus handouts, design eBooks, and previous year papers" },
        ],
      },
    ],
  },
  {
    id: "section:exams",
    name: "EXAMS & ASSESSMENTS",
    icon: CheckSquare,
    description: "Assignments, submissions, mock quizzes and entrance test series",
    mainMenus: [
      {
        id: "menu:assignments",
        name: "Assignments & Homework",
        url: "#",
        icon: CheckSquare,
        description: "Sketching challenges, studio tasks, and portfolio critiques",
        submenus: [
          { id: "/assignments", name: "All Assignments", url: "/assignments", icon: CheckSquare, permission: "assignments:read", description: "Sketching challenges, studio tasks, and portfolio critiques" },
          { id: "/submissions", name: "Student Submissions & Grading", url: "/submissions", icon: CheckSquare, permission: "assignments:read", description: "Student assignment reviews, submissions, and grading" },
        ],
      },
      {
        id: "menu:tests",
        name: "Quizzes & Online Tests",
        url: "#",
        icon: Trophy,
        description: "Full-length mock entrance examinations and simulation tests",
        submenus: [
          { id: "/test-series", name: "Online Test Series", url: "/test-series", icon: Trophy, permission: "tests:read", description: "Full-length mock entrance examinations and simulation tests" },
          { id: "/question-bank", name: "Question Bank", url: "/question-bank", icon: FileQuestion, permission: "tests:read", description: "Subject question banks, MCQ answer keys, and explanations" },
          { id: "/quizzes", name: "Quizzes & Mock Tests", url: "/quizzes", icon: HelpCircle, permission: "tests:read", description: "Timed entrance mock examinations and automated scorecards" },
          { id: "/test-reports", name: "Test Results & Reports", url: "/test-reports", icon: BarChart2, permission: "tests:read", description: "Student attempt logs, marks breakdown, and rank cards" },
          { id: "/scholarship-test", name: "Scholarship Entrance Exam", url: "/scholarship-test", icon: GraduationCap, permission: "scholarship:read", description: "Scholarship applicant leads, test scores, and discount authorizations" },
        ],
      },
    ],
  },
  {
    id: "section:students",
    name: "STUDENTS & ADMISSIONS",
    icon: Users,
    description: "Student directory, admissions, course enrollment and attendance",
    mainMenus: [
      {
        id: "menu:student-admin",
        name: "Student Administration",
        url: "#",
        icon: UserPlus,
        description: "Search, filter, manage admissions, and view complete student records",
        submenus: [
          { id: "/students", name: "Student Directory", url: "/students", icon: Users, permission: "students:read", description: "Search, filter, manage admissions, and view complete student records" },
          { id: "/add-student", name: "New Student Enrolment", url: "/add-student", icon: UserPlus, permission: "students:manage", description: "Register and enroll a new student into the academy LMS database" },
          { id: "/attendance", name: "Daily Attendance Tracker", url: "/attendance", icon: CalendarCheck, permission: "attendance:read", description: "Record daily lecture, classroom studio, and mock examination attendance" },
        ],
      },
    ],
  },
  {
    id: "section:fees",
    name: "FEES & ACCOUNTS",
    icon: CreditCard,
    description: "Fee collections, payment receipts and outstanding fee recovery",
    mainMenus: [
      {
        id: "menu:fee-mgmt",
        name: "Fee Management",
        url: "#",
        icon: CreditCard,
        description: "Comprehensive fee receipt tracking, revenue collection reports, and payment logs",
        submenus: [
          { id: "/received-fee", name: "Received Fee Payments", url: "/received-fee", icon: CreditCard, permission: "fees:read", description: "Comprehensive fee receipt tracking, revenue collection reports, and payment logs" },
          { id: "/outstanding-fee", name: "Outstanding Fee Dues", url: "/outstanding-fee", icon: AlertCircle, permission: "fees:read", description: "Real-time outstanding balance tracking and fee recovery management" },
        ],
      },
    ],
  },
  {
    id: "section:communication",
    name: "COMMUNICATION & REPORTS",
    icon: Megaphone,
    description: "Institutional announcements, campus directory and counselor reports",
    mainMenus: [
      {
        id: "/announcements",
        name: "Notice & Announcements",
        url: "/announcements",
        icon: Megaphone,
        permission: "announcements:read",
        description: "Broadcast examination date updates, studio project schedules, and alerts",
        submenus: [],
      },
      {
        id: "/centre-details",
        name: "Centre & Campus Directory",
        url: "/centre-details",
        icon: Building,
        permission: "centres:read",
        description: "Manage registered partner colleges, institutional contacts, and centers",
        submenus: [],
      },
      {
        id: "/performance-report",
        name: "Academic Performance Report",
        url: "/performance-report",
        icon: TrendingUp,
        permission: "reports:read",
        description: "Comprehensive analytics on center revenues, counselor conversions, and velocity",
        submenus: [],
      },
    ],
  },
  {
    id: "section:admin",
    name: "SYSTEM & WEB ADMIN CONTROL",
    icon: ShieldCheck,
    description: "Page structure, website settings, staff permissions and audit logs",
    mainMenus: [
      {
        id: "menu:admin-settings",
        name: "Administration & Settings",
        url: "#",
        icon: Settings,
        description: "Configure navigation menus, role permissions, and sidebar icon linkages",
        submenus: [
          { id: "/page-structure-lms", name: "LMS Page Structure", url: "/page-structure-lms", icon: ListTree, permission: "settings:manage", description: "Configure navigation menus, role permissions, and sidebar icon linkages" },
          { id: "/website-settings", name: "Website Settings", url: "/website-settings", icon: Globe, permission: "settings:manage", description: "Configure banners, notification tickers, home page sections, and website data" },
          { id: "/user-access", name: "Staff Access & Permissions", url: "/user-access", icon: ShieldCheck, permission: "users:manage", description: "Configure staff user accounts, role authorizations, and operational privileges" },
          { id: "/icon-menu", name: "Menu Icons Upload", url: "/icon-menu", icon: Sparkles, permission: "settings:manage", description: "Configure quick-access icon menus, shortcuts, and dashboard linkages" },
          { id: "/user-log-file", name: "User Activity Logs", url: "/user-log-file", icon: FileText, permission: "audit:read", description: "Track system user activity logs, login trails, and security audit events" },
          { id: "/institute", name: "Super Admin Institute Profile", url: "/institute", icon: Building2, permission: "settings:manage", description: "View and configure institutional accreditation, centers, and branch metadata" },
        ],
      },
    ],
  },
];

// Helper to flatten hierarchical structure into linear sidebarOrder list
export const flattenHierarchy = (hierarchy) => {
  const result = [];
  (hierarchy || []).forEach((item) => {
    if (item.isStandalone) {
      if (item.mainMenus && item.mainMenus.length > 0) {
        result.push(item.mainMenus[0].url || "/dashboard");
      }
    } else {
      if (item.id) result.push(item.id);
      (item.mainMenus || []).forEach((main) => {
        if (main.submenus && main.submenus.length > 0) {
          main.submenus.forEach((sub) => {
            if (sub.url && !result.includes(sub.url)) {
              result.push(sub.url);
            }
          });
        } else if (main.url && main.url !== "#" && !result.includes(main.url)) {
          result.push(main.url);
        }
      });
    }
  });
  return result;
};

// Helper to serialize hierarchy state for JSON persistence (stripping non-serializable properties)
export const serializeHierarchy = (hierarchy) => {
  if (!Array.isArray(hierarchy)) return [];
  return hierarchy.map((sec) => ({
    id: sec.id,
    name: sec.name,
    isStandalone: Boolean(sec.isStandalone),
    description: sec.description || "",
    mainMenus: (sec.mainMenus || []).map((m) => ({
      id: m.id,
      name: m.name,
      url: m.url || "#",
      description: m.description || "",
      submenus: (m.submenus || []).map((sub) => ({
        id: sub.id,
        name: sub.name,
        url: sub.url,
        permission: sub.permission || "",
        description: sub.description || "",
      })),
    })),
  }));
};

// Helper to hydrate a saved hierarchy from JSON by re-attaching Lucide React icon components
export const hydrateHierarchy = (savedHierarchy) => {
  if (!Array.isArray(savedHierarchy) || savedHierarchy.length === 0) {
    return DEFAULT_LMS_HIERARCHY;
  }

  // Create lookup maps for fast icon and metadata retrieval
  const defaultSectionMap = new Map();
  const defaultMainMenuMap = new Map();
  const defaultSubmenuMap = new Map();

  DEFAULT_LMS_HIERARCHY.forEach((sec) => {
    defaultSectionMap.set(sec.id, sec);
    (sec.mainMenus || []).forEach((m) => {
      defaultMainMenuMap.set(m.id, m);
      (m.submenus || []).forEach((sub) => {
        defaultSubmenuMap.set(sub.id || sub.url, sub);
        if (sub.url) defaultSubmenuMap.set(sub.url, sub);
      });
    });
  });

  const hydrated = savedHierarchy.map((sec) => {
    const defSec = defaultSectionMap.get(sec.id) || {};
    const hydratedMainMenus = (sec.mainMenus || []).map((m) => {
      const defMenu = defaultMainMenuMap.get(m.id) || {};
      const hydratedSubs = (m.submenus || [])
        .filter((sub) => {
          const subUrl = (sub.url || "").toLowerCase();
          const subId = (sub.id || "").toLowerCase();
          const subName = (sub.name || "").toLowerCase();
          return (
            subUrl !== "/admissions" &&
            subUrl !== "/admission" &&
            subId !== "/admissions" &&
            subId !== "/admission" &&
            !subName.includes("course admission") &&
            !subName.includes("general admission")
          );
        })
        .map((sub) => {
          const defSub = defaultSubmenuMap.get(sub.id || sub.url) || {};
          return {
            ...defSub,
            ...sub,
            icon: defSub.icon || sub.icon || FolderOpen,
          };
        });
      return {
        ...defMenu,
        ...m,
        icon: defMenu.icon || m.icon || FolderOpen,
        submenus: hydratedSubs,
      };
    });

    return {
      ...defSec,
      ...sec,
      icon: defSec.icon || sec.icon || Layers,
      mainMenus: hydratedMainMenus,
    };
  });

  // Ensure any default sections missing from saved hierarchy are appended at the end
  const savedSecIds = new Set(savedHierarchy.map((s) => s.id));
  DEFAULT_LMS_HIERARCHY.forEach((defSec) => {
    if (!savedSecIds.has(defSec.id)) {
      hydrated.push(defSec);
    }
  });

  return hydrated;
};

