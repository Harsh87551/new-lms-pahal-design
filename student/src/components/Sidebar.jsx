import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  User,
  GraduationCap,
  Users,
  Video,
  CalendarCheck,
  BookOpen,
  FileText,
  Award,
  CreditCard,
  Bell,
  HelpCircle,
  FileCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const Sidebar = ({ isOpen = true, onClose }) => {
  const { student } = useAuth();

  const handleNavClick = () => {
    if (onClose && window.innerWidth < 768) {
      onClose();
    }
  };

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/profile", label: "My Profile", icon: User },
    { section: "STUDY & CLASSES" },
    { to: "/courses", label: "My Courses", icon: GraduationCap },
    { to: "/batches", label: "My Batches", icon: Users },
    { to: "/classes", label: "Live Classes", icon: Video },
    // { to: "/attendance", label: "Attendance", icon: CalendarCheck },
    { to: "/materials", label: "Study Materials", icon: BookOpen },
    // { to: "/assignments", label: "Assignments", icon: FileText },
    { to: "/tests", label: "Tests & Quizzes", icon: Award },
    { to: "/results", label: "My Reports", icon: FileCheck },
    { section: "FEES & PAYMENTS" },
    { to: "/fees", label: "Fee Details", icon: CreditCard },
    // { to: "/certificates", label: "Certificates", icon: Award },
    { section: "NOTICES & SUPPORT" },
    { to: "/announcements", label: "Notices", icon: Bell },
    { to: "/support", label: "Help & Support", icon: HelpCircle },
  ];

  return (
    <aside className={`sidebar ${!isOpen ? "collapsed" : ""}`}>
      {/* Brand Header */}
      <div
        className="sidebar-header"
        style={{
          // padding: isOpen ? "6px 14px" : "6px",
          overflow: "hidden",
          backgroundColor: "#ffffff",
          justifyContent: "center",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <img
          src="/assets/logopahal.jpg.jpeg"
          alt="Pahal Design"
          style={{
            width: "100%",
            height: "100%",
            maxHeight: "48px",
            objectFit: "contain",
            display: "block",
            transform: isOpen ? "scale(1.25)" : "scale(1.1)",
            transformOrigin: "center center",
            transition: "transform 0.22s ease",
          }}
        />
      </div>

      {/* Nav List */}
      <nav className="sidebar-nav">
        {navItems.map((item, idx) => {
          if (item.section) {
            return (
              <div key={idx} className="nav-section-title">
                {item.section}
              </div>
            );
          }
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={handleNavClick}
              title={item.label}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={19} className="nav-item-icon" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div
            className="user-avatar-sm"
            title={`${student?.name || "Student"} (ID: ${student?.student_id || "—"})`}
          >
            {(student?.name || "S").charAt(0).toUpperCase()}
          </div>
          <div className="user-info-text">
            <div className="user-info-name">{student?.name || "Student"}</div>
            <div className="user-info-role">ID: {student?.student_id || "—"}</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
