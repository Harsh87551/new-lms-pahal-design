/**
 * Role-Based Access Control (RBAC) & Dynamic Permissions Utility
 * Strictly enforces sidebar visibility and URL route protection based on database permissions.
 */

// Mapping of application route paths to specific allowed numeric permission IDs
// Each sub-page requires its own specific permission ID from 25_page_structure or lms_page_structure.
export const ROUTE_PERMISSION_MAP = {
  // Dashboard
  "/dashboard": [1, 45, 101, 46, 102],
  "/admin-dashboard": [45, 101],
  "/user-dashboard": [46, 102, 1],

  // CRM & Leads
  "/enquiry-details": [55],
  "/enquiries": [55],
  "/enquiry": [55],

  "/lead-manager": [22, 6, 10, 15, 16, 18, 19, 21, 24],
  "/lead-details": [22, 6, 10, 15, 16, 18, 19, 21, 24],
  "/leads": [22, 6, 10, 15, 16, 18, 19, 21, 24],
  "/lead_history": [22, 6, 10, 15, 16, 18, 19, 21, 24, 50, 51, 64, 65, 66, 67, 68],
  "/lead-history": [22, 6, 10, 15, 16, 18, 19, 21, 24, 50, 51, 64, 65, 66, 67, 68],

  "/college-leads": [50],
  "/college-lead": [50],
  "/college-lead-manager": [50],

  "/download-question-lead": [51],
  "/download-question-leads": [51],
  "/download_question_lead": [51],

  "/work-with-us": [64],
  "/work_with_us": [64],
  "/workwithus": [64],

  "/interest-form": [65],
  "/interest_form": [65],
  "/interestform": [65],

  "/partner-with-us": [66],
  "/partner_with_us": [66],
  "/partnerwithus": [66],

  "/scholarship-test": [67, 324],
  "/scholarship_test": [67, 324],
  "/scholarshiptest": [67, 324],

  "/contact-us": [68],
  "/contact_us": [68],
  "/contactus": [68],
  "/contact-for-query": [68],

  "/integration": [23],
  "/lead-integration": [23],
  "/lead_integration": [23],
  "/leadintegration": [23],

  // Academic & Courses
  "/courses": [47, 211],
  "/course-category": [47, 211, 214],
  "/course-details": [47, 211],
  "/subjects": [212],
  "/batches": [69, 213],
  "/batch-details": [69, 213],
  "/batchdetails": [69, 213],

  // Digital Classroom / Online Classes
  "/classes": [70, 221],
  "/online-classes": [70, 221],
  "/live-class": [70, 221],
  "/live-classes": [70, 221],
  "/add-live-class": [70, 221],
  "/add-new-class": [70, 221],
  "/students-live": [70, 221],
  "/add-student-live": [70, 221],
  "/addclasses": [70, 221],
  "/lectures": [70, 221],
  "/lessons": [222],
  "/materials": [223],
  "/past-papers": [226],

  // Exams & Tests
  "/assignments": [311],
  "/submissions": [312],
  "/quizzes": [322],
  "/test-series": [321],
  "/test-series/questions": [321],
  "/test-series/comprehensions": [321],
  "/test-series/reports": [321, 323],
  "/online-test-series": [321],
  "/mock-tests": [321],
  "/test-frontend": [321],
  "/question-bank": [321],
  "/questionbank_testseries": [321],
  "/test-reports": [323],
  "/test-reports/evaluate": [323],
  "/test-results": [323],
  "/testreport": [323],
  "/results": [323],

  // Students & Admissions
  "/students": [63, 411],
  "/student-directory": [63, 411],
  "/admissions": [63, 411, 413, 56, 57],
  "/admission": [63, 411, 413, 56, 57],
  "/admission-details": [63, 411, 413, 56, 57],
  "/general-admission": [56, 413],
  "/coursewise-admission": [57, 413],
  "/new-admission": [62, 412],
  "/add-student": [62, 412],
  "/addstudents": [62, 412],
  "/addstudent": [62, 412],
  "/new-student": [62, 412],
  "/attendance": [414],

  // Fees & Accounts
  "/fees": [60, 58, 511, 512],
  "/fee-details": [60, 58, 511, 512],
  "/received-fee": [60, 511],
  "/received-fees": [60, 511],
  "/outstanding-fee": [58, 512],
  "/outstanding-fees": [58, 512],
  "/overdue-fee": [59, 58, 512],
  "/cleared-fee": [61, 60, 511],

  // Communication & Reports
  "/announcements": [610],
  "/notice-board": [610],
  "/centre-details": [2, 49, 620],
  "/college-details": [2, 49, 620],
  "/branches": [2, 49, 620],
  "/performance-report": [4, 630],
  "/performance_report": [4, 630],
  "/performancereport": [4, 630],

  // System Administration
  "/settings": [7, 43, 44, 48, 2, 47, 69, 11],
  "/operational-settings": [7, 43, 44, 48, 2, 47, 69, 11],
  "/website-settings": [11, 712],
  "/website_settings": [11, 712],
  "/page-structure-lms": [12, 711],
  "/page_structure": [12, 711],
  "/page-structure": [12, 711],
  "/icon-menu": [13, 714],
  "/icon_menu": [13, 714],
  "/menu-icon": [13, 714],
  "/menu": [13, 714],
  "/user-access": [3, 713],
  "/user_access": [3, 713],
  "/hrmembers": [3, 713],
  "/user-members": [3, 713],
  "/user-log-file": [42, 715],
  "/logfiles": [42, 715],
  "/institute": [14, 716],
  "/hidden-items": [717],
  "/hidden_items": [717],
  "/hiddenitems": [717],

  // Account & Profile
  "/profile": [801],
  "/change-password": [802],
  "/logout": [803],
  logout: [803],
};

export const DEFAULT_ACCOUNT_PERMISSION_IDS = [801, 802, 803];

/**
 * Parse permissions string into a Set of numeric IDs
 */
export const getUserPermissionSet = (user) => {
  if (!user || !user.permissions) return new Set();
  const raw = String(user.permissions).split(",");
  const set = new Set();
  raw.forEach((s) => {
    const n = Number(s.trim());
    if (!isNaN(n) && n > 0) set.add(n);
  });
  return set;
};

/**
 * Check if the user has explicit Panel Module Permissions configured
 */
export const hasExplicitPermissions = (user) => getUserPermissionSet(user).size > 0;

/**
 * Check if the active user is a Master Web Admin
 * Any non-root user (id !== 1) with explicit Panel Module Permissions strictly obeys those permissions.
 */
export const isUserAdmin = (user, isImpersonating = false) => {
  if (!user || isImpersonating) return false;
  if (Number(user.id) === 1) return true;
  if (hasExplicitPermissions(user)) return false;
  const lowerRole = (user.role || "").toLowerCase();
  const lowerType = (user.type || "").toLowerCase();
  const lowerDesig = (user.designation || "").toLowerCase();
  return (
    Number(user.admin) === 1 ||
    lowerRole === "admin" ||
    lowerType === "admin" ||
    lowerDesig === "web admin" ||
    lowerDesig === "admin"
  );
};

/**
 * Check if the active user is a Super Admin (without explicit restricted permissions)
 */
export const isUserSuperAdmin = (user, isImpersonating = false) => {
  if (!user || isImpersonating) return false;
  if (hasExplicitPermissions(user)) return false;
  const lowerRole = (user.role || "").toLowerCase();
  const lowerType = (user.type || "").toLowerCase();
  const lowerDesig = (user.designation || "").toLowerCase();
  return (
    lowerRole.includes("super admin") ||
    lowerRole.includes("superadmin") ||
    lowerType.includes("super admin") ||
    lowerType.includes("superadmin") ||
    lowerDesig.includes("super admin") ||
    lowerDesig.includes("superadmin") ||
    Number(user.id) === 2
  );
};

/**
 * Check if a route path is permitted for the active user
 */
export const isRoutePermitted = (rawPath, user, isImpersonating = false) => {
  if (!user) return false;

  // Master Web Admin has unrestricted access across all routes
  if (isUserAdmin(user, isImpersonating)) return true;

  // Super Admin retains full access level across standard routes
  if (isUserSuperAdmin(user, isImpersonating)) {
    const lower = (rawPath || "").toLowerCase();
    if (
      lower.includes("page-structure") ||
      lower.includes("page_structure") ||
      lower.includes("icon-menu")
    ) {
      const permSet = getUserPermissionSet(user);
      return permSet.has(12) || permSet.has(13) || permSet.has(711) || permSet.has(714);
    }
    return true;
  }

  // Common routes accessible to all authenticated users
  const cleanPath = (rawPath || "").split("?")[0].trim().toLowerCase();
  if (cleanPath === "/profile" || cleanPath === "/change-password" || cleanPath === "/logout") {
    return true;
  }

  // Dashboard permissions
  if (cleanPath === "/dashboard" || cleanPath === "/admin-dashboard" || cleanPath === "/user-dashboard" || cleanPath === "/") {
    const permSet = getUserPermissionSet(user);
    if (permSet.size === 0) return true;
    if (cleanPath === "/user-dashboard") {
      return permSet.has(1) || permSet.has(46) || permSet.has(102);
    }
    if (cleanPath === "/admin-dashboard") {
      return permSet.has(1) || permSet.has(45) || permSet.has(101);
    }
    return permSet.has(1) || permSet.has(45) || permSet.has(46) || permSet.has(101) || permSet.has(102);
  }

  // Check specific operational setting tab permissions if path contains ?tab=
  if (rawPath && rawPath.includes("?tab=")) {
    const permSet = getUserPermissionSet(user);
    const tabMatch = rawPath.match(/[?&]tab=([^&]+)/);
    const tabName = tabMatch ? tabMatch[1].toLowerCase() : "";
    if (tabName === "lead-source") return permSet.has(43);
    if (tabName === "lead-status") return permSet.has(44);
    if (tabName === "lead-sub-stage") return permSet.has(48);
    if (tabName === "branches" || tabName === "centre-details") return permSet.has(2) || permSet.has(620);
    if (tabName === "courses") return permSet.has(47) || permSet.has(211);
    if (tabName === "batches") return permSet.has(69) || permSet.has(213);
    if (tabName === "website-settings") return permSet.has(11) || permSet.has(712);
  }

  const permSet = getUserPermissionSet(user);
  if (permSet.size === 0) return false;

  // Look up required IDs for route
  const requiredIds = ROUTE_PERMISSION_MAP[cleanPath];
  if (!requiredIds || requiredIds.length === 0) {
    // Check partial route match
    for (const [routePattern, ids] of Object.entries(ROUTE_PERMISSION_MAP)) {
      if (cleanPath.startsWith(routePattern)) {
        return ids.some((id) => permSet.has(id));
      }
    }
    return false;
  }

  return requiredIds.some((id) => permSet.has(id));
};

/**
 * Filter an item or submenu in the sidebar
 */
export const isMenuItemPermitted = (item, user, isImpersonating = false) => {
  if (!item || !user) return false;

  if (isUserAdmin(user, isImpersonating)) return true;

  if (isUserSuperAdmin(user, isImpersonating)) {
    const route = item.url ? item.url.toLowerCase() : "";
    if (
      route.includes("page-structure") ||
      route.includes("page_structure") ||
      route.includes("icon-menu")
    ) {
      const permSet = getUserPermissionSet(user);
      return permSet.has(12) || permSet.has(13) || permSet.has(711) || permSet.has(714);
    }
    return true;
  }

  const permSet = getUserPermissionSet(user);

  // If item has submenus, check if at least one submenu is permitted
  if (item.submenus && item.submenus.length > 0) {
    return item.submenus.some((sub) => isMenuItemPermitted(sub, user, isImpersonating));
  }

  // If numeric ID matches
  if (typeof item.id === "number" && permSet.has(item.id)) {
    return true;
  }

  // Check URL / Route permission
  if (item.url && item.url !== "#") {
    return isRoutePermitted(item.url, user, isImpersonating);
  }

  return false;
};

/**
 * Resolve canonical permission ID and all legacy aliases for a sidebar route URL
 */
export const getPermissionMetaForUrl = (rawUrl) => {
  const url = (rawUrl || "").trim();
  const lower = url.toLowerCase();

  if (lower.includes("?tab=")) {
    const tabMatch = lower.match(/[?&]tab=([^&]+)/);
    const tabName = tabMatch ? tabMatch[1] : "";
    if (tabName === "lead-source") return { permId: 43, permAliases: [43] };
    if (tabName === "lead-status") return { permId: 44, permAliases: [44] };
    if (tabName === "lead-sub-stage") return { permId: 48, permAliases: [48] };
    if (tabName === "branches" || tabName === "centre-details") return { permId: 2, permAliases: [2, 620] };
    if (tabName === "courses") return { permId: 47, permAliases: [47, 211] };
    if (tabName === "batches") return { permId: 69, permAliases: [69, 213] };
    if (tabName === "website-settings") return { permId: 11, permAliases: [11, 712] };
  }

  const clean = lower.split("?")[0];
  if (clean === "/dashboard") return { permId: 45, permAliases: [45, 101] };
  if (clean === "/user-dashboard") return { permId: 46, permAliases: [46, 102, 1] };

  const mapped = ROUTE_PERMISSION_MAP[clean];
  if (Array.isArray(mapped) && mapped.length > 0) {
    return { permId: mapped[0], permAliases: mapped };
  }
  return { permId: null, permAliases: [] };
};

/**
 * Build the PANEL MODULE PERMISSIONS tree directly from the active sidebar hierarchy
 * (so UserAccessPage matches the exact current sidebar structure & hierarchy).
 */
export const buildPermissionMenuTree = (
  hierarchy = [],
  inactiveSidebarItems = [],
  coderHiddenItems = []
) => {
  const inactiveSet = new Set(Array.isArray(inactiveSidebarItems) ? inactiveSidebarItems : []);
  inactiveSet.delete("section:crm");
  const hiddenSet = new Set(Array.isArray(coderHiddenItems) ? coderHiddenItems : []);

  const tree = [];

  (hierarchy || []).forEach((sec) => {
    if (!sec) return;
    if (inactiveSet.has(sec.id) || hiddenSet.has(sec.id)) return;

    (sec.mainMenus || []).forEach((menu) => {
      if (!menu) return;
      if (
        inactiveSet.has(menu.id) ||
        (menu.url && menu.url !== "#" && inactiveSet.has(menu.url)) ||
        hiddenSet.has(menu.id) ||
        (menu.url && menu.url !== "#" && hiddenSet.has(menu.url))
      ) {
        return;
      }

      const submenus = [];
      (menu.submenus || []).forEach((sub) => {
        if (!sub) return;
        if (
          inactiveSet.has(sub.id) ||
          (sub.url && inactiveSet.has(sub.url)) ||
          hiddenSet.has(sub.id) ||
          (sub.url && hiddenSet.has(sub.url))
        ) {
          return;
        }
        const meta = getPermissionMetaForUrl(sub.url || sub.id);
        if (!meta.permId) return;
        submenus.push({
          id: meta.permId,
          permAliases: meta.permAliases,
          key: sub.id || sub.url,
          name: sub.name,
          url: sub.url,
        });
      });

      if (submenus.length > 0) {
        tree.push({
          id: menu.id || menu.name,
          sectionName: sec.name,
          name: menu.name,
          url: menu.url,
          submenus,
        });
      } else if (menu.url && menu.url !== "#") {
        const meta = getPermissionMetaForUrl(menu.url);
        if (meta.permId) {
          tree.push({
            id: meta.permId,
            permAliases: meta.permAliases,
            sectionName: sec.name,
            name: menu.name,
            url: menu.url,
            submenus: [],
          });
        }
      }
    });
  });

  // Ensure bottom account items (My Profile, Change Password, Logout) are always visible in permissions tree
  const existingUrls = new Set(tree.map((item) => (item.url || "").toLowerCase()));
  const accountDefaults = [
    { id: 801, permAliases: [801], sectionName: "Account", name: "My Profile", url: "/profile", submenus: [] },
    { id: 802, permAliases: [802], sectionName: "Account", name: "Change Password", url: "/change-password", submenus: [] },
    { id: 803, permAliases: [803], sectionName: "Account", name: "Logout", url: "logout", submenus: [] },
  ];
  accountDefaults.forEach((accItem) => {
    if (
      !existingUrls.has(accItem.url.toLowerCase()) &&
      !inactiveSet.has(accItem.url) &&
      !hiddenSet.has(accItem.url)
    ) {
      tree.push(accItem);
    }
  });

  return tree;
};
