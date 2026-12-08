/**
 * Utility to determine the primary assigned landing page for a user.
 * College users -> /college-leads
 * Regular lead managers / staff -> /lead-details
 * Enquiry users -> /enquiry-details
 * Student managers -> /students
 * Super Admins -> /dashboard
 */
export const getUserMainLandingRoute = (user, isImpersonating) => {
    if (!user)
        return "/login";
    // Check if true Super Admin / Admin (admin = 1 or role/type/desig includes admin/superadmin and not impersonating)
    const lowerRole = (user.role || "").toLowerCase();
    const lowerType = (user.type || "").toLowerCase();
    const lowerDesig = (user.designation || "").toLowerCase();
    const isTestAdmin =
        lowerRole === "test admin" ||
        lowerType === "test admin" ||
        lowerDesig === "test admin";
    if (isTestAdmin) {
        return "/test-series";
    }
    const isAdmin = !isTestAdmin && (Number(user.admin) === 1 ||
        lowerType.includes("admin") ||
        lowerRole.includes("admin") ||
        lowerDesig.includes("admin") ||
        lowerType.includes("super") ||
        lowerRole.includes("super") ||
        lowerDesig.includes("super"));
    if (isAdmin && !isImpersonating && lowerType !== "college" && lowerDesig !== "college" && lowerRole !== "college") {
        return "/dashboard";
    }
    const perms = (user.permissions || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const lowerName = (user.name || "").toLowerCase();
    const lowerInst = (user.institutename || user.institute || "").toLowerCase();
    // 1. College Users / College Partners
    const isCollege = lowerType === "college" ||
        lowerDesig === "college" ||
        perms.includes("50") ||
        !!(user.collegelist && user.collegelist.trim()) ||
        lowerName.includes("college") ||
        lowerName.includes("university") ||
        lowerName.includes("village") ||
        lowerInst.includes("college") ||
        lowerInst.includes("university");
    if (isCollege) {
        return "/college-leads";
    }
    // 1.5. Dashboard (Admin Dashboard: 45, 101, 1; User/Faculty Dashboard: 46, 102)
    if (perms.includes("45") || perms.includes("101") || perms.includes("1")) {
        return "/dashboard";
    }
    if (perms.includes("46") || perms.includes("102")) {
        return "/user-dashboard";
    }
    // 2. Lead Details / Lead Manager permissions (50 is college, 22/6/10 is lead manager)
    if (perms.includes("22") || perms.includes("6") || perms.includes("10") || perms.includes("2")) {
        return "/lead-details";
    }
    // 3. Enquiry Details
    if (perms.includes("55") || lowerName.includes("enquiry") || lowerDesig.includes("enquiry")) {
        return "/enquiry-details";
    }
    // 4. Students
    if (perms.includes("8") || perms.includes("9") || perms.includes("63")) {
        return "/students";
    }
    // 5. Admissions (Fallback to Students)
    if (perms.includes("4") || perms.includes("5")) {
        return "/students";
    }
    // 6. Fees
    if (perms.includes("11") || perms.includes("12")) {
        return "/fees";
    }
    // 7. Online Classes
    if (perms.includes("14")) {
        return "/classes";
    }
    // 7.5. Test Series
    if (perms.includes("321") || perms.includes("323")) {
        return "/test-series";
    }
    // 8. Campaign / Web Forms
    if (perms.includes("51"))
        return "/download-question-lead";
    if (perms.includes("52"))
        return "/work-with-us";
    if (perms.includes("53"))
        return "/partner-with-us";
    if (perms.includes("54"))
        return "/interest-form";
    if (perms.includes("56"))
        return "/scholarship-test";
    if (perms.includes("57"))
        return "/contact-us";
    // 9. Operational Settings
    if (perms.includes("3") || perms.includes("7")) {
        return "/settings";
    }
    // 10. User Access / Super Admin
    if (perms.includes("13")) {
        return "/hrmembers";
    }
    // Default fallback for staff/counselors/operators: Lead Details
    return "/lead-details";
};
