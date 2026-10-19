import React from "react";
import { Link } from "react-router-dom";
import { List } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./UserNavTabs.css";
export const UserNavTabs = ({ activeTab }) => {
    const { user, isImpersonating } = useAuth();
    const lowerRole = (user?.role || "").toLowerCase();
    const lowerType = (user?.type || "").toLowerCase();
    const lowerDesig = (user?.designation || "").toLowerCase();
    // Admin / Super Admin check (when not impersonating a restricted user)
    const isAdmin = !isImpersonating &&
        (Number(user?.admin) === 1 ||
            lowerType === "admin" ||
            lowerRole === "admin" ||
            lowerRole === "super admin" ||
            lowerDesig === "super admin" ||
            lowerDesig === "admin");
    const perms = (user?.permissions || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    // Permission checks for each tab
    // 1. Manage Users: Sub ID 3 or Parent ID 33 (User Access Control)
    const canManageUsers = isAdmin || perms.includes("3") || perms.includes("33");
    // 2. Super Admin: Sub ID 14 or Parent ID 7 (Operational Settings)
    const canSuperAdmin = isAdmin || perms.includes("14") || perms.includes("7");
    // 3. Daily Report: Sub ID 4 or Parent ID 33
    const canDailyReport = isAdmin || perms.includes("4") || perms.includes("33");
    // 4. College Details: Sub ID 49 or 50 or Parent ID 33 or College role/type
    const canCollegeDetails = isAdmin ||
        perms.includes("49") ||
        perms.includes("50") ||
        perms.includes("33") ||
        lowerType === "college" ||
        lowerRole === "college" ||
        lowerDesig === "college" ||
        Boolean(user?.collegelist && user.collegelist.trim());
    const hasAnyTab = canManageUsers || canSuperAdmin || canDailyReport || canCollegeDetails;
    if (!hasAnyTab) {
        return null;
    }
    return (<ul className="hrm-tabs-header">
      {canManageUsers && (<li className={`hrm-tab-item ${activeTab === "manage-users" ? "active" : ""}`}>
          <Link to="/hrmembers" className={`hrm-tab-link ${activeTab === "manage-users" ? "active" : ""}`}>
            <List size={13} className={activeTab === "manage-users" ? "tab-icon-green" : "tab-icon-red"}/>
            <span>Manage Users</span>
          </Link>
        </li>)}

    

      {canDailyReport && (<li className={`hrm-tab-item ${activeTab === "daily-report" ? "active" : ""}`}>
          <Link to="/performance-report" className={`hrm-tab-link ${activeTab === "daily-report" ? "active" : ""}`}>
            <List size={13} className={activeTab === "daily-report" ? "tab-icon-green" : "tab-icon-red"}/>
            <span>Daily Report</span>
          </Link>
        </li>)}

      {canCollegeDetails && (<li className={`hrm-tab-item ${activeTab === "college-details" ? "active" : ""}`}>
          <Link to="/college-details" className={`hrm-tab-link ${activeTab === "college-details" ? "active" : ""}`}>
            <List size={13} className={activeTab === "college-details" ? "tab-icon-green" : "tab-icon-red"}/>
            <span>College Details</span>
          </Link>
        </li>)}
    </ul>);
};
export default UserNavTabs;
