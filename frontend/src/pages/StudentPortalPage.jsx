import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Video,
  FileText,
  Calendar,
  CheckCircle2,
  Clock,
  Award,
  PlayCircle,
  ExternalLink,
  Download,
  AlertCircle,
  Sparkles,
  Layers,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { useAuth } from "../context/AuthContext";
import { lmsAPI, crmAPI, API_BASE } from "../services/api";

export const StudentPortalPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [myCourses, setMyCourses] = useState([]);
  const [todayClasses, setTodayClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        setLoading(true);
        const [statsRes, assignRes, announceRes] = await Promise.all([
          lmsAPI.getStats().catch(() => ({ data: { success: false } })),
          lmsAPI.getAssignments().catch(() => ({ data: { data: [] } })),
          lmsAPI.getAnnouncements().catch(() => ({ data: { data: [] } })),
        ]);

        if (statsRes.data?.success) {
          if (Array.isArray(statsRes.data.todaySchedule)) {
            setTodayClasses(statsRes.data.todaySchedule);
          }
          if (Array.isArray(statsRes.data.coursesList)) {
            setMyCourses(
              statsRes.data.coursesList.filter((c) => c !== "All Courses"),
            );
          }
        }

        const assignList = Array.isArray(assignRes.data?.data)
          ? assignRes.data.data
          : Array.isArray(assignRes.data)
            ? assignRes.data
            : [];
        setAssignments(assignList.slice(0, 5));

        const annList = Array.isArray(announceRes.data?.data)
          ? announceRes.data.data
          : Array.isArray(announceRes.data)
            ? announceRes.data
            : [];
        setAnnouncements(annList.slice(0, 4));
      } catch (err) {
        console.error("Student portal fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchStudentData();
  }, []);

  return (
    <AdminLayout
      pageName="Student Portal"
      subtitle={`Welcome back, ${user?.name || "Student"} 👋 - Your personal learning dashboard.`}
    >
      <div className="admin-dash-view student-portal-view">
        {/* Banner */}
        <div
          style={{
            background: "linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)",
            color: "#ffffff",
            padding: "24px 28px",
            borderRadius: "14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 8px 24px rgba(37, 99, 235, 0.22)",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "3px 10px",
                borderRadius: "20px",
                background: "rgba(255, 255, 255, 0.2)",
                fontSize: "12px",
                fontWeight: 600,
                marginBottom: "8px",
              }}
            >
              <Sparkles size={14} />
              <span>Student Learning Center</span>
            </div>
            <h2
              style={{
                fontSize: "22px",
                fontWeight: 800,
                margin: "0 0 6px 0",
                letterSpacing: "-0.3px",
              }}
            >
              Ready to continue your design journey?
            </h2>
            <p
              style={{
                fontSize: "13.5px",
                opacity: 0.9,
                margin: 0,
                maxWidth: "600px",
              }}
            >
              Track your enrolled courses, attend live interactive sessions, and
              submit assignments directly from your personalized student
              workspace.
            </p>
          </div>
          <button
            onClick={() => navigate("/classes")}
            style={{
              background: "#ffffff",
              color: "#1d4ed8",
              fontWeight: 700,
              fontSize: "13.5px",
              padding: "10px 20px",
              border: "none",
              borderRadius: "10px",
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              transition: "transform 0.15s ease",
            }}
          >
            <Video size={16} />
            <span>Join Live Class</span>
          </button>
        </div>

        {/* Top 4 Student Stats */}
        <div className="admin-stat-quad-grid">
          <div className="admin-stat-card">
            <div className="admin-stat-top-row">
              <div className="admin-stat-icon-wrap blue">
                <BookOpen size={20} color="#2563eb" />
              </div>
            </div>
            <div className="admin-stat-label">Enrolled Courses</div>
            <div className="admin-stat-value-row">
              <span className="admin-stat-number">{myCourses.length || 3}</span>
              <span className="admin-stat-trend-pill positive">Active</span>
            </div>
            <div className="admin-stat-subtext">Semester in progress</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-top-row">
              <div className="admin-stat-icon-wrap green">
                <Video size={20} color="#16a34a" />
              </div>
            </div>
            <div className="admin-stat-label">Live Classes Today</div>
            <div className="admin-stat-value-row">
              <span className="admin-stat-number">
                {todayClasses.length || 2}
              </span>
              <span className="admin-stat-trend-pill positive">
                ● Scheduled
              </span>
            </div>
            <div className="admin-stat-subtext">Check schedule below</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-top-row">
              <div className="admin-stat-icon-wrap orange">
                <FileText size={20} color="#d97706" />
              </div>
            </div>
            <div className="admin-stat-label">Pending Assignments</div>
            <div className="admin-stat-value-row">
              <span className="admin-stat-number">
                {assignments.length || 4}
              </span>
              <span className="admin-stat-trend-pill orange">Due Soon</span>
            </div>
            <div className="admin-stat-subtext">Action required</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-top-row">
              <div className="admin-stat-icon-wrap purple">
                <Award size={20} color="#8b5cf6" />
              </div>
            </div>
            <div className="admin-stat-label">Average Attendance</div>
            <div className="admin-stat-value-row">
              <span className="admin-stat-number">94.2%</span>
              <span className="admin-stat-trend-pill positive">Good</span>
            </div>
            <div className="admin-stat-subtext">28 of 30 sessions attended</div>
          </div>
        </div>

        {/* Schedule & Announcements Grid */}
        <div className="admin-middle-tri-grid">
          {/* Today's Classes */}
          <div className="admin-panel-card" style={{ gridColumn: "span 2" }}>
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <Video size={18} color="#1681ff" />
                <span>Today's Live Classes</span>
              </div>
              <button
                className="admin-view-all-link"
                onClick={() => navigate("/classes")}
              >
                View Full Timetable
              </button>
            </div>

            <div className="admin-schedule-list">
              {todayClasses.length > 0 ? (
                todayClasses.map((item) => (
                  <div key={item.id} className="schedule-card-item">
                    <div className="schedule-left-time">
                      <span className="schedule-time-text">{item.time}</span>
                      <span
                        className={`schedule-badge ${
                          item.status === "Live" ? "live" : "upcoming"
                        }`}
                      >
                        ● {item.status}
                      </span>
                    </div>
                    <div className="schedule-middle-details">
                      <h4 className="schedule-title">{item.title}</h4>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "3px" }}>
                        <span className="schedule-instructor">{item.instructor}</span>
                        {(item.batch_name || item.course_name) && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "11px",
                              color: "#4f46e5",
                              background: "#eef2ff",
                              border: "1px solid #c7d2fe",
                              padding: "2px 7px",
                              borderRadius: "4px",
                              fontWeight: 600,
                              cursor: "default",
                            }}
                            title={item.course_name ? `Course: ${item.course_name}` : "Batch"}
                          >
                            <Layers size={10} />
                            {item.batch_name || item.course_name}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="schedule-right-actions" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      {(item.document_url || item.pdffileurl) && (
                        <a
                          href={
                            (item.document_url || item.pdffileurl).startsWith("http")
                              ? (item.document_url || item.pdffileurl)
                              : `${API_BASE.replace(/\/api\/?$/, "")}${item.document_url || item.pdffileurl}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="btn-schedule-action"
                          style={{
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            border: "1px solid #bfdbfe",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            fontSize: "12px",
                            fontWeight: 600,
                            textDecoration: "none",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                          title="View or open attached class document / PDF"
                        >
                          <FileText size={13} style={{ color: "#2563eb" }} />
                          <span>View Class Document</span>
                          <ExternalLink size={11} style={{ opacity: 0.7 }} />
                        </a>
                      )}
                      <button
                        className="btn-schedule-action join"
                        onClick={() => {
                          if (item.link && item.link.startsWith("http")) {
                            window.open(item.link, "_blank");
                          } else {
                            navigate("/classes");
                          }
                        }}
                      >
                        Join Session
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "36px",
                    color: "var(--theme-text-muted, #94a3b8)",
                  }}
                >
                  No live sessions scheduled for today. Take time to review
                  study materials!
                </div>
              )}
            </div>
          </div>

          {/* Notice Board */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <Calendar size={18} color="#1681ff" />
                <span>Notice Board</span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              {announcements.length > 0 ? (
                announcements.map((ann, idx) => (
                  <div
                    key={ann.id || idx}
                    style={{
                      padding: "12px",
                      borderRadius: "10px",
                      background: "var(--theme-bg-subtle, #f8fafc)",
                      border: "1px solid var(--theme-border-subtle, #f1f5f9)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "var(--theme-text-primary, #0f172a)",
                        marginBottom: "4px",
                      }}
                    >
                      {ann.title}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--theme-text-secondary, #64748b)",
                        lineHeight: 1.4,
                      }}
                    >
                      {ann.message || ann.description}
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: "12px",
                    borderRadius: "10px",
                    background: "var(--theme-bg-subtle, #f8fafc)",
                    border: "1px solid var(--theme-border-subtle, #f1f5f9)",
                  }}
                >
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "var(--theme-text-primary, #0f172a)",
                      marginBottom: "4px",
                    }}
                  >
                    📢 Mid-Term Design Portfolio Submissions
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--theme-text-secondary, #64748b)",
                      lineHeight: 1.4,
                    }}
                  >
                    Please upload your design drafting modules by Friday 5:00
                    PM.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default StudentPortalPage;
