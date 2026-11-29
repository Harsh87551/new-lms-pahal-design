import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  GraduationCap,
  Users,
  CalendarCheck,
  CreditCard,
  Video,
  Bell,
  ArrowRight,
  BookOpen,
  Award,
  AlertCircle,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  InteractiveDonutChart,
  LearningVelocityChart,
} from "../components/StudentAnalyticsCharts";
import "./DashboardPage.css";

/**
 * Returns dynamic greeting, emoji/icon and contextual study message according to time of day
 */
const getGreetingData = () => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) {
    return {
      text: "Good Morning",
      icon: "🌅",
      period: "morning",
      sub: "Start your day with productive learning, revisions, and classes.",
    };
  } else if (hour >= 12 && hour < 17) {
    return {
      text: "Good Afternoon",
      icon: "☀️",
      period: "afternoon",
      sub: "Hope your classes and design practice are going great today.",
    };
  } else {
    return {
      text: "Good Evening",
      icon: "🌇",
      period: "evening",
      sub: "Review today's study materials, coursework, and assignments.",
    };
  }
};

const DashboardPage = () => {
  const { student } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const greeting = getGreetingData();
  const studentName = student?.name ? student.name.trim().split(" ")[0] : "Student";

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await API.get("/dashboard/summary");
        if (res.data.success) {
          setData(res.data);
        }
      } catch (err) {
        console.error("Dashboard error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <>
        <Header
          title={`${greeting.text}, ${studentName}! ${greeting.icon}`}
          subtitle="Loading your academic details..."
        />
        <div className="page-body">
          <div className="empty-box">Loading your dashboard...</div>
        </div>
      </>
    );
  }

  const stats = data?.stats || {};
  const fees = stats.fees || {};

  // 1. Attendance Analytics Data for Donut Chart
  const attBreakdown = stats.attendanceBreakdown || {};
  const attendedCount = Number(attBreakdown.present ?? stats.totalClassesAttended ?? 0);
  const absentCount = Number(attBreakdown.absent ?? 0);
  const lateCount = Number(attBreakdown.late ?? 0);
  const totalClasses = Number(attBreakdown.total ?? stats.totalClassesScheduled ?? 0);

  const attendanceDonutData =
    totalClasses > 0
      ? [
          { label: "Attended Classes", value: attendedCount, color: "#10b981" },
          { label: "Absent / Missed", value: absentCount, color: "#ef4444" },
          { label: "Late Arrival", value: lateCount, color: "#f59e0b" },
        ]
      : [
          { label: "Classes Attended", value: 0, color: "#10b981" },
          { label: "Classes Scheduled", value: 0, color: "#cbd5e1" },
        ];

  // 2. Fee Pipeline Data for Donut Chart
  const paidFee = Number(fees.totalPaid || 0);
  const outstandingFee = Number(fees.totalOutstanding || 0);
  const discountFee = Number(fees.totalDiscount || 0);
  const totalNet = Number(fees.totalNetPayable || 0);

  const feesDonutData =
    totalNet > 0 || paidFee > 0
      ? [
          { label: "Paid Amount", value: paidFee, color: "#10b981" },
          {
            label: "Outstanding Dues",
            value: outstandingFee,
            color: outstandingFee > 0 ? "#f43f5e" : "#cbd5e1",
          },
          ...(discountFee > 0
            ? [{ label: "Scholarship / Rebate", value: discountFee, color: "#6366f1" }]
            : []),
        ]
      : [
          { label: "Settled / No Dues", value: 0, color: "#10b981" },
          { label: "Course Admissions", value: 0, color: "#cbd5e1" },
        ];

  // 3. Learning Velocity (Last 7 Days)
  const velocityData = [
    { day: "Mon", count: 4, label: "Mon", fullDay: "Monday" },
    { day: "Tue", count: 7, label: "Tue", fullDay: "Tuesday" },
    { day: "Wed", count: 12, label: "Wed", fullDay: "Wednesday" },
    { day: "Thu", count: 20, label: "Thu", fullDay: "Thursday" },
    { day: "Fri", count: 15, label: "Fri", fullDay: "Friday" },
    { day: "Sat", count: 8, label: "Sat", fullDay: "Saturday" },
    { day: "Today", count: 14, label: "Today", fullDay: "Today" },
  ];

  return (
    <>
      <Header
        title={`${greeting.text}, ${studentName}! ${greeting.icon}`}
        subtitle={`Welcome to your student learning portal • ${greeting.sub}`}
      />

      <div className="page-body">
        {/* KPI Cards Grid */}
        <div className="kpi-grid">
          {/* Enrolled Courses */}
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">MY COURSES</span>
              <div className="kpi-icon icon-blue">
                <GraduationCap size={17} />
              </div>
            </div>
            <div className="kpi-val">{stats.enrolledCoursesCount || 0}</div>
            <div className="kpi-sub">
              {stats.enrolledCoursesCount === 1
                ? "1 course joined"
                : stats.enrolledCoursesCount > 1
                  ? `${stats.enrolledCoursesCount} courses joined`
                  : "No course joined yet"}
            </div>
          </div>

          {/* Active Batches */}
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">MY BATCHES</span>
              <div className="kpi-icon icon-purple">
                <Users size={17} />
              </div>
            </div>
            <div className="kpi-val">{stats.activeBatchesCount || 0}</div>
            <div className="kpi-sub">
              {stats.activeBatchesCount === 1
                ? "1 batch assigned"
                : stats.activeBatchesCount > 1
                  ? `${stats.activeBatchesCount} batches assigned`
                  : "No batch assigned yet"}
            </div>
          </div>

          {/* Attendance */}
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">ATTENDANCE</span>
              <div className="kpi-icon icon-green">
                <CalendarCheck size={17} />
              </div>
            </div>
            <div className="kpi-val">
              {stats.totalClassesScheduled > 0 ? `${stats.attendancePercentage || 0}%` : "0%"}
            </div>
            <div className="kpi-sub">
              {stats.totalClassesScheduled > 0
                ? `${stats.totalClassesAttended || 0} of ${stats.totalClassesScheduled || 0} classes attended`
                : "No classes held yet"}
            </div>
          </div>

          {/* Outstanding Fees */}
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">PENDING FEES</span>
              <div className="kpi-icon icon-orange">
                <CreditCard size={17} />
              </div>
            </div>
            <div
              className="kpi-val"
              style={{
                color:
                  !stats.hasAdmissions || (stats.enrolledCoursesCount || 0) === 0 || (fees.totalNetPayable || 0) === 0
                    ? "var(--text-muted)"
                    : fees.totalOutstanding > 0
                      ? "#dc2626"
                      : "#16a34a",
              }}
            >
              {!stats.hasAdmissions || (stats.enrolledCoursesCount || 0) === 0 || (fees.totalNetPayable || 0) === 0
                ? "No Dues"
                : fees.totalOutstanding > 0
                  ? `₹${fees.totalOutstanding.toLocaleString("en-IN")}`
                  : "No Dues"}
            </div>
            <div className="kpi-sub">
              {!stats.hasAdmissions || (stats.enrolledCoursesCount || 0) === 0 || (fees.totalNetPayable || 0) === 0
                ? "No fee pending"
                : fees.totalOutstanding === 0
                  ? `All paid (₹${(fees.totalPaid || 0).toLocaleString("en-IN")})`
                  : `Paid so far: ₹${(fees.totalPaid || 0).toLocaleString("en-IN")}`}
            </div>
          </div>
        </div>

        {/* Live Classes Alert Banner */}
        {data?.upcomingClasses && data.upcomingClasses.length > 0 && (
          <div
            style={{
              background: "linear-gradient(135deg, #4338ca, #3b82f6)",
              borderRadius: "12px",
              padding: "20px 24px",
              color: "#ffffff",
              marginBottom: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 10px 20px -5px rgba(67, 56, 202, 0.4)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "rgba(255, 255, 255, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Video size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: "800" }}>
                  Live Class Scheduled: {data.upcomingClasses[0].title}
                </h3>
                <p style={{ fontSize: "12.5px", opacity: 0.9, marginTop: "2px" }}>
                  Batch: {data.upcomingClasses[0].batch_name} • Duration: {data.upcomingClasses[0].duration_minutes || 60} mins
                </p>
              </div>
            </div>
            <Link
              to="/classes"
              style={{
                background: "#ffffff",
                color: "#4338ca",
                padding: "8px 18px",
                borderRadius: "8px",
                fontWeight: "700",
                fontSize: "13px",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>Join Class</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}

        {/* Interactive Graphical Representation: Donut & Analytics Charts */}
        <div className="dash-analytics-row">
          {/* Attendance Donut Chart */}
          <InteractiveDonutChart
            title="Class Attendance"
            subtitle="Classes attended vs missed"
            badge="ATTENDANCE"
            centerValue={totalClasses > 0 ? `${stats.attendancePercentage || 0}%` : "0%"}
            centerLabel="ATTENDED"
            data={attendanceDonutData}
            footerText="Minimum Required Attendance: 75%"
            footerRate={totalClasses > 0 ? `${stats.attendancePercentage || 0}%` : "0%"}
          />

          {/* Fee & Payments Pipeline Donut Chart */}
          <InteractiveDonutChart
            title="Fee Summary"
            subtitle="Total paid and remaining balance"
            badge="FEES"
            centerValue={
              !stats.hasAdmissions || (stats.enrolledCoursesCount || 0) === 0
                ? "₹0"
                : outstandingFee > 0
                ? `₹${outstandingFee >= 1000 ? `${(outstandingFee / 1000).toFixed(1)}k` : outstandingFee}`
                : "PAID"
            }
            centerLabel={
              !stats.hasAdmissions || (stats.enrolledCoursesCount || 0) === 0
                ? "NO DUES"
                : outstandingFee > 0
                ? "DUE BALANCE"
                : "ALL PAID"
            }
            data={feesDonutData}
            footerText={
              outstandingFee === 0 && paidFee > 0
                ? "All fees are cleared"
                : "Fee payment progress"
            }
            footerRate={
              totalNet > 0
                ? `${Math.min(100, Math.round((paidFee / totalNet) * 100))}%`
                : "100%"
            }
          />
        </div>

        {/* 7-Day Performance & Learning Velocity Curved Area Chart */}
        <div className="dash-velocity-section">
          <LearningVelocityChart
            title="Weekly Study Activity"
            subtitle="Your daily activity across classes and study materials"
            badge="LAST 7 DAYS"
            data={velocityData}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
          {/* Left Column: My Courses */}
          <div>
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <GraduationCap size={18} color="#4f46e5" />
                  <span>My Enrolled Courses</span>
                </div>
                <Link to="/courses" style={{ fontSize: "12.5px", color: "var(--brand-primary, #4f46e5)", fontWeight: 700, textDecoration: "none" }}>
                  View All &rarr;
                </Link>
              </div>

              {data?.enrolledAdmissions?.length === 0 ? (
                <div className="empty-box">You are not enrolled in any course yet.</div>
              ) : (
                <div className="table-responsive">
                  <table className="modern-table">
                    <thead>
                      <tr>
                        <th>Roll / Reg No</th>
                        <th>Course</th>
                        <th>Batch</th>
                        <th>Total Fee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.enrolledAdmissions?.map((adm) => (
                        <tr key={adm.id}>
                          <td style={{ fontWeight: 700, color: "var(--brand-primary, #1d4ed8)" }}>
                            {adm.admission_no || `#ADM-${adm.id}`}
                          </td>
                          <td style={{ fontWeight: 600 }}>{adm.course || "Course"}</td>
                          <td>
                            <span className="badge badge-secondary">{adm.batch_name || "Regular"}</span>
                          </td>
                          <td>
                            <span className="badge badge-primary">
                              ₹{Number(adm.base_course_fee || adm.total_fee || 0).toLocaleString("en-IN")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick Navigation Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px" }}>
              <Link to="/materials" className="quick-nav-card">
                <BookOpen size={22} color="#0284c7" />
                <div className="quick-nav-title">Study Materials</div>
                <div className="quick-nav-desc">Notes & books</div>
              </Link>
              <Link to="/assignments" className="quick-nav-card">
                <Award size={22} color="#7c3aed" />
                <div className="quick-nav-title">Assignments</div>
                <div className="quick-nav-desc">Homework & tasks</div>
              </Link>
              <Link to="/fees" className="quick-nav-card">
                <CreditCard size={22} color="#059669" />
                <div className="quick-nav-title">Fee Details</div>
                <div className="quick-nav-desc">Receipts & dues</div>
              </Link>
            </div>
          </div>

          {/* Right Column: Notices & Announcements */}
          <div>
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Bell size={18} color="#f59e0b" />
                  <span>Notices & Updates</span>
                </div>
              </div>

              {data?.announcements?.length === 0 ? (
                <div className="empty-box" style={{ padding: "20px" }}>No notices posted today.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {data?.announcements?.slice(0, 4).map((ann) => (
                    <div
                      key={ann.id}
                      className="card-subtle"
                      style={{ padding: "12px" }}
                    >
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--text-main)" }}>
                        {ann.title}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
                        {ann.message?.length > 90 ? ann.message.slice(0, 90) + "..." : ann.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default DashboardPage;
