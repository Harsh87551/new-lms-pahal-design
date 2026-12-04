import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  BookOpen,
  Video,
  FileText,
  TrendingUp,
  Trophy,
  Calendar,
  MoreVertical,
  Plus,
  ChevronRight,
  UserCheck,
  CreditCard,
  Layers,
  Search,
  X,
  RefreshCw,
  CheckCircle2,
  LayoutDashboard,
  Target,
  BarChart3,
  Filter,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { useAuth } from "../context/AuthContext";
import { lmsAPI, crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import StudentPortalPage from "./StudentPortalPage";
import "./Dashboard.css";
import "./CoursesView.css";

export const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // If logged in user is a Student, redirect or render the dedicated Student Portal!
  if (
    user &&
    (user.role === "Student" ||
      user.type === "Student" ||
      user.designation === "Student")
  ) {
    return <StudentPortalPage />;
  }

  // Live Database States
  const [stats, setStats] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [coursePerf, setCoursePerf] = useState([]);
  const [todaySchedule, setTodaySchedule] = useState([]);
  const [dbTrendData, setDbTrendData] = useState({});
  const [needsAttention, setNeedsAttention] = useState({
    pendingFaculty: 0,
    overdueAssignments: 0,
    paymentReviews: 0,
    batchRequests: 0,
  });
  const [availableCourses, setAvailableCourses] = useState(["All Courses"]);
  const [topChannels, setTopChannels] = useState([]);
  const [leadFunnel, setLeadFunnel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filter States
  const [trendRange, setTrendRange] = useState("Last 6 Months");
  const [courseFilter, setCourseFilter] = useState("All Courses");
  const [coursePerfFilter, setCoursePerfFilter] = useState("Top Courses");
  const [studentSearch, setStudentSearch] = useState("");
  const debouncedStudentSearch = useDebounce(studentSearch, 300);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Modal State for Quick Create Course
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseCategory, setNewCourseCategory] = useState("Design");
  const [newCourseFees, setNewCourseFees] = useState("2,499");
  const [isSubmittingCourse, setIsSubmittingCourse] = useState(false);
  const [createCourseError, setCreateCourseError] = useState("");

  // Fetch live stats and all dynamic LMS dashboard sections from MySQL backend
  const fetchStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await lmsAPI.getStats();
      if (res.data?.success) {
        if (res.data.stats) {
          setStats(res.data.stats);
        }
        if (Array.isArray(res.data.recentEnrollments)) {
          setEnrollments(res.data.recentEnrollments);
        }
        if (Array.isArray(res.data.coursePerformance)) {
          setCoursePerf(res.data.coursePerformance);
        }
        if (Array.isArray(res.data.todaySchedule)) {
          setTodaySchedule(res.data.todaySchedule);
        }
        if (res.data.trendData) {
          setDbTrendData(res.data.trendData);
        }
        if (res.data.needsAttention) {
          setNeedsAttention(res.data.needsAttention);
        }
        if (Array.isArray(res.data.coursesList)) {
          setAvailableCourses(res.data.coursesList);
        }
        if (Array.isArray(res.data.topChannels)) {
          setTopChannels(res.data.topChannels);
        }
        if (Array.isArray(res.data.leadFunnel)) {
          setLeadFunnel(res.data.leadFunnel);
        }
        if (isRefresh) {
          setToastMessage("Dashboard updated with live MySQL data");
          setTimeout(() => setToastMessage(null), 3000);
        }
      }
    } catch (err) {
      console.warn("Could not fetch LMS database stats:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Enrollment Trend Data resolved dynamically from MySQL
  const trendData = useMemo(() => {
    if (
      dbTrendData &&
      Array.isArray(dbTrendData[trendRange])
    ) {
      return dbTrendData[trendRange];
    }
    return [];
  }, [trendRange, dbTrendData]);

  
  // Filtered Enrollments for Modern Table using debounced search
  const filteredEnrollments = useMemo(() => {
    const q = debouncedStudentSearch.toLowerCase().trim();
    return enrollments.filter((item) => {
      const matchesSearch =
        !q ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.email && item.email.toLowerCase().includes(q)) ||
        (item.course && item.course.toLowerCase().includes(q));
      const matchesCourse =
        courseFilter === "All Courses" ||
        (item.course &&
          item.course.toLowerCase().trim() ===
            courseFilter.toLowerCase().trim());
      return Boolean(matchesSearch && matchesCourse);
    });
  }, [enrollments, debouncedStudentSearch, courseFilter]);

  const toggleSelectAll = () => {
    if (
      selectedStudentIds.length === filteredEnrollments.length &&
      filteredEnrollments.length > 0
    ) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredEnrollments.map((s) => s.id));
    }
  };

  const toggleSelectStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  // Create course dynamically into MySQL database
  const handleCreateCourseSubmit = async (e) => {
    e.preventDefault();
    if (!newCourseName.trim()) return;
    setIsSubmittingCourse(true);
    setCreateCourseError("");
    try {
      const res = await crmAPI.createCourse({
        coursename: newCourseName.trim(),
        category: newCourseCategory,
        instructor: user?.name || "Ms. Priya Sharma",
        total_lessons: 24,
        students_count: 0,
        fees: newCourseFees || "2,499",
        status: 1, // Published
      });
      if (res.data?.success) {
        setShowCreateModal(false);
        setNewCourseName("");
        setToastMessage(
          `Course "${newCourseName.trim()}" created successfully in MySQL!`,
        );
        setTimeout(() => setToastMessage(null), 3500);
        // Refresh dashboard from database
        await fetchStats(true);
      } else {
        setCreateCourseError(res.data?.message || "Failed to create course");
      }
    } catch (err) {
      console.error("Create course error:", err);
      setCreateCourseError(
        err.response?.data?.message || "Could not save course to database",
      );
    } finally {
      setIsSubmittingCourse(false);
    }
  };

  const dashboardActions = (
    <>
      <button
        className="btn-dash-refresh"
        onClick={() => fetchStats(true)}
        disabled={refreshing}
        title="Refresh dynamic data from MySQL"
      >
        <RefreshCw size={14} className={refreshing ? "fa-spin" : ""} />
        <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
      </button>

    </>
  );

  return (
    <AdminLayout
      title="Dashboard"
      pageName="Dashboard"
      icon={<LayoutDashboard size={24} className="lead-page-title-icon" />}
      subtitle="Welcome back! 👋 Here's a quick overview of your learning platform."
      actions={dashboardActions}
    >
      <div className="admin-dash-view">
        {/* Dynamic Toast Feedback */}
        {toastMessage && (
          <div
            style={{
              position: "fixed",
              top: 76,
              right: 24,
              zIndex: 9999,
              backgroundColor: "#10b981",
              color: "#ffffff",
              padding: "10px 18px",
              borderRadius: "8px",
              boxShadow: "0 10px 25px -5px rgba(0,0,0,0.2)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "14px",
              fontWeight: 500,
              animation: "fadeIn 0.25s ease-out",
            }}
          >
            <CheckCircle2 size={18} />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Dashboard Content */}

        {/* ====================================================================
            ROW 1: 4 KPI STAT CARDS
            ==================================================================== */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Leads + Today's Leads */}
          <div
            className="cv-kpi-card cv-card-blue"
            onClick={() => navigate("/leads-manager")}
            role="button"
            tabIndex={0}
            title="Click to view all leads"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL LEADS</span>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "#dbeafe",
                  color: "#1d4ed8",
                }}
              >
                Today: {loading && !stats ? "..." : Number(stats?.todayLeads ?? 0).toLocaleString()}
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">
                {loading && !stats
                  ? "..."
                  : Number(stats?.totalLeads ?? 0).toLocaleString()}
              </div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Target size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Total Untouched Leads + Today's Untouched Leads */}
          <div
            className="cv-kpi-card cv-card-red"
            onClick={() => navigate("/leads-manager?status=Untouched")}
            role="button"
            tabIndex={0}
            title="Click to view untouched leads"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL UNTOUCHED LEADS</span>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "#fee2e2",
                  color: "#b91c1c",
                }}
              >
                Today: {loading && !stats ? "..." : Number(stats?.todayUntouchedLeads ?? 0).toLocaleString()}
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">
                {loading && !stats
                  ? "..."
                  : Number(stats?.totalUntouchedLeads ?? 0).toLocaleString()}
              </div>
              <div className="cv-kpi-icon-box cv-box-red">
                <FileText size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Total Enrolled Students + Today's Enrolled Students */}
          <div
            className="cv-kpi-card cv-card-green"
            onClick={() => navigate("/students")}
            role="button"
            tabIndex={0}
            title="Click to view all enrolled students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL ENROLLED STUDENTS</span>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "#dcfce7",
                  color: "#15803d",
                }}
              >
                Today: {loading && !stats ? "..." : Number(stats?.todayStudents ?? 0).toLocaleString()}
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">
                {loading && !stats
                  ? "..."
                  : Number(stats?.totalStudents ?? 0).toLocaleString()}
              </div>
              <div className="cv-kpi-icon-box cv-box-green">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Today's Classes & Today's Tests */}
          <div
            className="cv-kpi-card cv-card-purple"
            style={{ cursor: "default" }}
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TODAY&apos;S CLASSES &amp; TESTS</span>
              <div className="cv-kpi-icon-box cv-box-purple" style={{ width: "32px", height: "32px" }}>
                <Video size={16} />
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
                marginTop: "6px",
              }}
            >
              <div
                onClick={() => navigate("/classes")}
                role="button"
                tabIndex={0}
                title="View today's classes"
                style={{
                  background: "#f5f3ff",
                  border: "1px solid #ede9fe",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: "11px", fontWeight: 600, color: "#6d28d9" }}>
                  Classes Today
                </div>
                <div style={{ fontSize: "20px", fontWeight: 800, color: "#5b21b6", lineHeight: 1.2 }}>
                  {loading && !stats ? "..." : (stats?.liveClassesToday ?? 0)}
                </div>
              </div>
              <div
                onClick={() => navigate("/test-series")}
                role="button"
                tabIndex={0}
                title="View today's tests"
                style={{
                  background: "#faf5ff",
                  border: "1px solid #f3e8ff",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: "11px", fontWeight: 600, color: "#7e22ce" }}>
                  Tests Today
                </div>
                <div style={{ fontSize: "20px", fontWeight: 800, color: "#6b21a8", lineHeight: 1.2 }}>
                  {loading && !stats ? "..." : (stats?.testsToday ?? 0)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
            ROW 2: ENROLLMENT TREND & RECENT ENROLLMENTS
            ==================================================================== */}
        <div className="admin-middle-tri-grid">
          {/* Box 1: Enrollment Trend (Dynamic Chart) */}
          <div className="admin-panel-card">
            <div className="admin-panel-header" style={{ gap: "12px" }}>
              <div className="admin-panel-title" style={{ whiteSpace: "nowrap" }}>
                <TrendingUp size={18} color="#1681ff" />
                <span>Enrollment Trend</span>
              </div>
              <Select
                options={[
                  { value: "Last 6 Months", label: "Last 6 Months" },
                  { value: "Last 3 Months", label: "Last 3 Months" },
                  { value: "This Year", label: "This Year" },
                ]}
                value={{ value: trendRange, label: trendRange }}
                onChange={(opt) => setTrendRange(opt?.value || "Last 6 Months")}
                isSearchable={false}
                styles={{
                  ...standard38SelectStyles,
                  control: (base, state) => ({
                    ...standard38SelectStyles.control(base, state),
                    minHeight: "34px",
                    height: "34px",
                    minWidth: "150px",
                  }),
                }}
              />
            </div>

            <div className="admin-chart-stage">
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart
                  data={trendData}
                  margin={{ top: 15, right: 15, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="enrollmentGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#1681ff"
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor="#1681ff"
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="month"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: "var(--theme-border, #e2e8f0)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="admin-chart-tooltip">
                            <div className="tooltip-month">
                              {label} {payload[0]?.payload?.year || new Date().getFullYear()}
                            </div>
                            <div className="tooltip-value">
                              {payload[0].value} enrollments
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="enrollments"
                    stroke="#1681ff"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#enrollmentGrad)"
                    dot={{
                      r: 4,
                      fill: "#1681ff",
                      stroke: "var(--theme-bg-card, #ffffff)",
                      strokeWidth: 2,
                    }}
                    activeDot={{
                      r: 6,
                      fill: "#1681ff",
                      stroke: "var(--theme-bg-card, #ffffff)",
                      strokeWidth: 3,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

            {/* Right Panel: Recent Enrollments Data Table (From MySQL students table) */}
          <div className="admin-panel-card enrollments-panel">
            <div
              className="admin-panel-header"
              style={{ flexDirection: "column", alignItems: "stretch", gap: "10px" }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <div className="admin-panel-title" style={{ whiteSpace: "nowrap" }}>
                  <Users size={18} color="#1681ff" />
                  <span>Recent Enrollments</span>
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#64748b",
                      background: "#f1f5f9",
                      padding: "2px 8px",
                      borderRadius: "999px",
                    }}
                  >
                    {filteredEnrollments.length} records
                  </span>
                </div>

                <div className="admin-table-filters" style={{ flexWrap: "nowrap" }}>
                  <div className="admin-table-search-wrap">
                    <Search size={14} color="#94a3b8" />
                    <input
                      type="text"
                      placeholder="Search students..."
                      className="admin-table-search-input"
                      style={{ width: "130px" }}
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                  </div>

                  <Select
                    options={availableCourses.map((c) => ({ value: c, label: c }))}
                    value={{ value: courseFilter, label: courseFilter }}
                    onChange={(opt) => setCourseFilter(opt?.value || "All Courses")}
                    isSearchable
                    styles={{
                      ...standard38SelectStyles,
                      control: (base, state) => ({
                        ...standard38SelectStyles.control(base, state),
                        minHeight: "34px",
                        height: "34px",
                        minWidth: "150px",
                        maxWidth: "175px",
                      }),
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="admin-table-container enrollments-scroll-container">
              <table className="admin-modern-table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredEnrollments.length > 0 &&
                          selectedStudentIds.length ===
                            filteredEnrollments.length
                        }
                        onChange={toggleSelectAll}
                        className="admin-checkbox"
                        aria-label="Select all students"
                      />
                    </th>
                    <th>Student Name</th>
                    <th>Batch</th>
                    <th>Enrollment Date</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEnrollments.length > 0 ? (
                    filteredEnrollments.map((student) => {
                      const isSelected = selectedStudentIds.includes(
                        student.id,
                      );
                      return (
                        <tr
                          key={student.id}
                          className={isSelected ? "row-selected" : ""}
                        >
                          <td>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectStudent(student.id)}
                              className="admin-checkbox"
                              aria-label={`Select ${student.name}`}
                            />
                          </td>
                          <td>
                            <div className="student-profile-cell">
                              <div
                                className="student-avatar-circle"
                                style={{
                                  backgroundColor:
                                    student.avatarColor || "#1681ff",
                                }}
                              >
                                {(student.name || "Student")
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                              <div className="student-name-block">
                                <span className="student-name-text">
                                  {student.name}
                                </span>
                                <span className="student-email-text">
                                  {student.email}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className="course-name-cell"
                              title={`Course: ${student.course || "General"}`}
                              style={{ cursor: "default" }}
                            >
                              {student.batch || (student.course ? `${student.course} Batch` : "General Batch")}
                            </span>
                          </td>
                          <td>
                            <span className="enrollment-date-cell">
                              {student.date}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`status-pill ${
                                student.status === "Active"
                                  ? "active"
                                  : "pending"
                              }`}
                            >
                              ● {student.status}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button
                              className="btn-table-dots"
                              title="View student details"
                              onClick={() =>
                                navigate(
                                  `/students?search=${encodeURIComponent(
                                    student.name || "",
                                  )}`,
                                )
                              }
                            >
                              •••
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          padding: "30px",
                          color: "#94a3b8",
                        }}
                      >
                        {loading
                          ? "Loading enrolled students from MySQL..."
                          : "No enrolled students matching criteria."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        
        </div>

        {/* ====================================================================
            ROW 3: TOP PERFORMING CHANNELS & FUNNEL
            ==================================================================== */}
        <div className="admin-middle-tri-grid" style={{ marginTop: "20px" }}>
          {/* Box 1: Top Performing Channels Table */}
          <div className="admin-panel-card">
            <div className="admin-panel-header" style={{ marginBottom: "12px" }}>
              <div>
                <div className="admin-panel-title" style={{ whiteSpace: "nowrap" }}>
                  <BarChart3 size={18} color="#1681ff" />
                  <span>Top Performing Channels</span>
                </div>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                  Lead distribution by traffic channel / publisher
                </div>
              </div>
            </div>

            {topChannels.length > 0 ? (
              <div className="admin-table-container" style={{ maxHeight: "360px", overflowY: "auto" }}>
                <table className="admin-modern-table" style={{ width: "100%" }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left" }}>Traffic Channel/Publisher</th>
                      <th style={{ textAlign: "right" }}>Lead</th>
                      <th style={{ textAlign: "right" }}>Lead %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topChannels.map((ch, idx) => (
                      <tr key={`${ch.source}-${idx}`}>
                        <td style={{ fontWeight: 500, color: "#1e293b" }}>
                          <span>{ch.source}</span>{" "}
                          <button
                            type="button"
                            onClick={() => navigate(`/leads-manager?source=${encodeURIComponent(ch.source)}`)}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#2563eb",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                              padding: "0 4px",
                              verticalAlign: "super",
                            }}
                          >
                            View
                          </button>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 600, color: "#334155" }}>
                          {Number(ch.count || 0).toLocaleString()}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 600, color: "#475569" }}>
                          {Number(ch.percentage || 0).toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: "28px 12px", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                {loading ? "Loading channels..." : "No channel data available yet."}
              </div>
            )}
          </div>

          {/* Box 2: Visual Trapezoid Funnel */}
          <div className="admin-panel-card">
            <div className="admin-panel-header" style={{ marginBottom: "12px" }}>
              <div>
                <div className="admin-panel-title" style={{ whiteSpace: "nowrap" }}>
                  <Filter size={18} color="#1681ff" />
                  <span>Funnel</span>
                </div>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                  Lead stage conversion overview
                </div>
              </div>
            </div>

            {(() => {
              const stageColorMap = {
                "total leads": "#1565c0",
                "hot lead": "#007bff",
                "hot": "#007bff",
                "warm lead": "#f5b800",
                "warm": "#f5b800",
                "untouched": "#008000",
                "untouched lead": "#008000",
                "cold lead": "#6f42c1",
                "cold": "#6f42c1",
                "admission done": "#2e9e66",
                "enrolled": "#2e9e66",
                "next year": "#ff0000",
                "not interested": "#dc2626",
              };
              const fallbackColors = ["#007bff", "#f5b800", "#008000", "#6f42c1", "#2e9e66", "#ff0000", "#0891b2"];

              const funnelItems = [
                {
                  stage: "Total Leads",
                  count: Number(stats?.totalLeads ?? 0),
                  color: "#1565c0",
                  onClick: () => navigate("/leads-manager"),
                },
                ...leadFunnel.slice(0, 7).map((item, i) => {
                  const key = String(item.stage || "").trim().toLowerCase();
                  return {
                    stage: item.stage,
                    count: Number(item.count || 0),
                    color: stageColorMap[key] || fallbackColors[i % fallbackColors.length],
                    onClick: () => navigate(`/leads-manager?status=${encodeURIComponent(item.stage)}`),
                  };
                }),
              ];

              const totalSegs = funnelItems.length;
              return (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "2px",
                    padding: "6px 8px 10px 8px",
                    width: "100%",
                  }}
                >
                  {funnelItems.map((seg, idx) => {
                    const topWidth = 92 - idx * (52 / Math.max(totalSegs, 1));
                    const bottomWidth =
                      idx === totalSegs - 1
                        ? topWidth
                        : 92 - (idx + 1) * (52 / Math.max(totalSegs, 1));
                    const insetBottom = ((topWidth - bottomWidth) / topWidth) * 50;
                    const clipPath =
                      idx === totalSegs - 1
                        ? "none"
                        : `polygon(0% 0%, 100% 0%, ${100 - insetBottom}% 100%, ${insetBottom}% 100%)`;

                    return (
                      <div
                        key={`${seg.stage}-${idx}`}
                        onClick={seg.onClick}
                        role="button"
                        tabIndex={0}
                        title={`${seg.stage}: ${seg.count.toLocaleString()} (Click to view)`}
                        style={{
                          width: `${topWidth}%`,
                          minWidth: "170px",
                          height: "46px",
                          backgroundColor: seg.color,
                          clipPath,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#ffffff",
                          fontWeight: 700,
                          fontSize: "12.5px",
                          lineHeight: 1.2,
                          cursor: "pointer",
                          userSelect: "none",
                          transition: "filter 0.15s ease",
                        }}
                      >
                        <span style={{ textShadow: "0 1px 2px rgba(0,0,0,0.25)" }}>{seg.stage}</span>
                        <span style={{ fontSize: "13px", fontWeight: 800, textShadow: "0 1px 2px rgba(0,0,0,0.25)" }}>
                          {seg.count.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

      </div>

   
    </AdminLayout>
  );
};

export default DashboardPage;
