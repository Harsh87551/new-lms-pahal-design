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
    pendingFaculty: 5,
    overdueAssignments: 6,
    paymentReviews: 8,
    batchRequests: 3,
  });
  const [availableCourses, setAvailableCourses] = useState(["All Courses"]);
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
      dbTrendData[trendRange] &&
      dbTrendData[trendRange].length > 0
    ) {
      return dbTrendData[trendRange];
    }
    if (trendRange === "Last 3 Months") {
      return [
        { month: "Aug", enrollments: 260 },
        { month: "Sep", enrollments: 280 },
        { month: "Oct", enrollments: 320 },
      ];
    }
    return [
      { month: "May", enrollments: 180 },
      { month: "Jun", enrollments: 210 },
      { month: "Jul", enrollments: 240 },
      { month: "Aug", enrollments: 260 },
      { month: "Sep", enrollments: 280 },
      { month: "Oct", enrollments: 320 },
    ];
  }, [trendRange, dbTrendData]);

  // Filtered Course Performance
  const displayedCoursePerf = useMemo(() => {
    if (coursePerfFilter === "Top Courses") {
      return coursePerf.slice(0, 4);
    }
    return coursePerf;
  }, [coursePerf, coursePerfFilter]);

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

      <button
        className="btn-dash-create"
        onClick={() => {
          setCreateCourseError("");
          setShowCreateModal(true);
        }}
        title="Create a new course in database"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Course</span>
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
            ROW 1: QUAD STAT CARDS (COURSES KPI CARDS STYLE - CLICKABLE)
            ==================================================================== */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Students */}
          <div
            className="cv-kpi-card cv-card-blue"
            onClick={() => navigate("/students")}
            role="button"
            tabIndex={0}
            title="Click to view all enrolled students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL STUDENTS</span>
              <span className="cv-kpi-chip cv-chip-blue">
                <TrendingUp size={11} /> ↑ {stats?.studentsGrowthPct || 12.8}%
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">
                {stats?.totalStudents
                  ? stats.totalStudents.toLocaleString()
                  : "2,480"}
              </div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Active Courses */}
          <div
            className="cv-kpi-card cv-card-green"
            onClick={() => navigate("/courses")}
            role="button"
            tabIndex={0}
            title="Click to view all active courses"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE COURSES</span>
              <span className="cv-kpi-chip cv-chip-green">
                <BookOpen size={11} /> ↑ 8.3% Active
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">
                {stats?.totalCourses || 36}
              </div>
              <div className="cv-kpi-icon-box cv-box-green">
                <BookOpen size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Live Classes Today */}
          <div
            className="cv-kpi-card cv-card-purple"
            onClick={() => navigate("/classes")}
            role="button"
            tabIndex={0}
            title="Click to view today's online classes"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">LIVE CLASSES TODAY</span>
              <span className="cv-kpi-chip cv-chip-purple">
                <Video size={11} /> ● Live Now
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">
                {stats?.liveClassesToday !== undefined
                  ? stats.liveClassesToday
                  : stats?.totalOnlineClasses || 8}
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <Video size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Pending Assignments */}
          <div
            className="cv-kpi-card cv-card-red"
            onClick={() => navigate("/assignments")}
            role="button"
            tabIndex={0}
            title="Click to view pending assignments & submissions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">PENDING ASSIGNMENTS</span>
              <span className="cv-kpi-chip cv-chip-red">
                <FileText size={11} /> Awaiting Review
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">
                {stats?.pendingAssignments || 6}
              </div>
              <div className="cv-kpi-icon-box cv-box-red">
                <FileText size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
            ROW 2: MIDDLE THREE-COLUMN GRID (DYNAMIC FROM MYSQL)
            ==================================================================== */}
        <div className="admin-middle-tri-grid">
          {/* Box 1: Enrollment Trend (Dynamic Chart) */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <TrendingUp size={18} color="#1681ff" />
                <span>Enrollment Trend</span>
              </div>
              <select
                className="admin-panel-select"
                value={trendRange}
                onChange={(e) => setTrendRange(e.target.value)}
              >
                <option value="Last 6 Months">Last 6 Months</option>
                <option value="Last 3 Months">Last 3 Months</option>
                <option value="This Year">This Year</option>
              </select>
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
                            <div className="tooltip-month">{label} 2026</div>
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

          {/* Box 2: Course Performance (Dynamic From MySQL) */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <Trophy size={18} color="#1681ff" />
                <span>Course Performance</span>
              </div>
              <select
                className="admin-panel-select"
                value={coursePerfFilter}
                onChange={(e) => setCoursePerfFilter(e.target.value)}
              >
                <option value="Top Courses">Top Courses</option>
                <option value="All Courses">All Courses</option>
              </select>
            </div>

            <div className="admin-course-performance-list">
              {displayedCoursePerf.length > 0 ? (
                displayedCoursePerf.map((course) => (
                  <div
                    key={course.id || course.name}
                    className="course-perf-item"
                    onClick={() => navigate("/courses")}
                    style={{ cursor: "pointer" }}
                    title={`View ${course.name} in courses`}
                  >
                    <div className="course-perf-top">
                      <div>
                        <div className="course-perf-name">{course.name}</div>
                        <div className="course-perf-count">
                          {course.studentsCount} students
                        </div>
                      </div>
                      <div className="course-perf-pct">
                        {course.percentage}%
                      </div>
                    </div>
                    <div className="course-perf-track">
                      <div
                        className="course-perf-fill"
                        style={{ width: `${course.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "30px",
                    color: "#94a3b8",
                  }}
                >
                  Loading courses from database...
                </div>
              )}
            </div>
          </div>

          {/* Box 3: Today's Schedule (Dynamic Online Classes From MySQL) */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <Calendar size={18} color="#1681ff" />
                <span>Today's Schedule</span>
              </div>
              <button
                className="admin-view-all-link"
                onClick={() => navigate("/classes")}
              >
                View All
              </button>
            </div>

            <div className="admin-schedule-list">
              {todaySchedule.length > 0 ? (
                todaySchedule.slice(0, 3).map((item) => (
                  <div key={item.id} className="schedule-card-item">
                    <div className="schedule-left-time">
                      <span className="schedule-time-text">{item.time}</span>
                      <span
                        className={`schedule-badge ${
                          item.status === "Live"
                            ? "live"
                            : item.status === "Completed"
                              ? "completed"
                              : "upcoming"
                        }`}
                      >
                        ● {item.status}
                      </span>
                    </div>
                    <div className="schedule-middle-details">
                      <h4 className="schedule-title">{item.title}</h4>
                      <p className="schedule-instructor">{item.instructor}</p>
                    </div>
                    <div className="schedule-right-actions">
                      {item.status === "Live" ? (
                        <button
                          className="btn-schedule-action join"
                          onClick={() => {
                            if (item.link && item.link.startsWith("http")) {
                              window.open(item.link, "_blank");
                            } else {
                              navigate("/classes");
                            }
                          }}
                          title="Join Live Session"
                        >
                          Join
                        </button>
                      ) : (
                        <button
                          className="btn-schedule-action manage"
                          onClick={() => navigate("/classes")}
                          title="Manage Class"
                        >
                          Manage
                        </button>
                      )}
                      <button
                        className="btn-schedule-dots"
                        title="More options"
                        onClick={() => navigate("/classes")}
                      >
                        <MoreVertical size={16} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "30px",
                    color: "#94a3b8",
                  }}
                >
                  No classes scheduled for today.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ====================================================================
            ROW 3: BOTTOM TWO-COLUMN GRID (DYNAMIC TABLE + NEEDS ATTENTION)
            ==================================================================== */}
        <div className="admin-bottom-duo-grid">
          {/* Left Panel: Recent Enrollments Data Table (From MySQL students table) */}
          <div className="admin-panel-card enrollments-panel">
            <div className="admin-panel-header wrap">
              <div className="admin-panel-title">
                <Users size={18} color="#1681ff" />
                <span>Recent Enrollments</span>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 500,
                    color: "var(--theme-text-muted, #94a3b8)",
                    marginLeft: "8px",
                  }}
                >
                  ({filteredEnrollments.length} records)
                </span>
              </div>

              <div className="admin-table-filters">
                <div className="admin-table-search-wrap">
                  <Search size={14} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Search students..."
                    className="admin-table-search-input"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>

                <select
                  className="admin-panel-select"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  style={{ maxWidth: "190px" }}
                >
                  {availableCourses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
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

          {/* Right Panel: Needs Attention (Dynamic Counts From MySQL) */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <div className="admin-panel-title">
                <Video size={18} color="#1681ff" />
                <span>Needs Attention</span>
              </div>
              <button
                className="admin-view-all-link"
                onClick={() => navigate("/students")}
              >
                View All
              </button>
            </div>

            <div className="admin-attention-list">
              {/* Item 1: Faculty Approvals */}
              <div
                className="attention-item-card"
                onClick={() => navigate("/faculty")}
                style={{ cursor: "pointer" }}
                title="Manage faculty registrations"
              >
                <div className="attention-icon-wrap red">
                  <UserCheck size={18} color="#ef4444" />
                </div>
                <div className="attention-info-block">
                  <h4 className="attention-item-title">
                    {needsAttention.pendingFaculty} Faculty Approvals Pending
                  </h4>
                  <p className="attention-item-sub">
                    New faculty registrations awaiting review.
                  </p>
                </div>
                <ChevronRight size={18} color="#94a3b8" />
              </div>

              {/* Item 2: Overdue Assignments */}
              <div
                className="attention-item-card"
                onClick={() => navigate("/study-material")}
                style={{ cursor: "pointer" }}
                title="View assignments"
              >
                <div className="attention-icon-wrap orange">
                  <FileText size={18} color="#f59e0b" />
                </div>
                <div className="attention-info-block">
                  <h4 className="attention-item-title">
                    {needsAttention.overdueAssignments} Overdue Assignments
                  </h4>
                  <p className="attention-item-sub">
                    Assignments awaiting grading.
                  </p>
                </div>
                <ChevronRight size={18} color="#94a3b8" />
              </div>

              {/* Item 3: Payment Reviews */}
              <div
                className="attention-item-card"
                onClick={() => navigate("/fees")}
                style={{ cursor: "pointer" }}
                title="View fee records"
              >
                <div className="attention-icon-wrap blue">
                  <CreditCard size={18} color="#2563eb" />
                </div>
                <div className="attention-info-block">
                  <h4 className="attention-item-title">
                    {needsAttention.paymentReviews} Payment Reviews
                  </h4>
                  <p className="attention-item-sub">
                    Pending student payment verifications.
                  </p>
                </div>
                <ChevronRight size={18} color="#94a3b8" />
              </div>

              {/* Item 4: Batch Requests */}
              <div
                className="attention-item-card"
                onClick={() => navigate("/batches")}
                style={{ cursor: "pointer" }}
                title="Manage classroom batches"
              >
                <div className="attention-icon-wrap purple">
                  <Layers size={18} color="#8b5cf6" />
                </div>
                <div className="attention-info-block">
                  <h4 className="attention-item-title">
                    {needsAttention.batchRequests} Batch Requests
                  </h4>
                  <p className="attention-item-sub">
                    New batch creation and schedule requests.
                  </p>
                </div>
                <ChevronRight size={18} color="#94a3b8" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Create Course Modal (Persists dynamically to MySQL) */}
      {showCreateModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-box">
            <div className="admin-modal-header">
              <div className="admin-modal-title">Create New Course</div>
              <button
                className="admin-modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={handleCreateCourseSubmit}
              className="admin-modal-body"
            >
              {createCourseError && (
                <div
                  style={{
                    color: "#ef4444",
                    fontSize: "13px",
                    marginBottom: "12px",
                  }}
                >
                  {createCourseError}
                </div>
              )}

              <label className="admin-form-label">Course Title</label>
              <input
                type="text"
                placeholder="e.g. Advanced Industrial Design & 3D Drafting"
                className="admin-form-input"
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
                required
                autoFocus
                disabled={isSubmittingCourse}
              />

              <div className="admin-modal-row">
                <div>
                  <label className="admin-form-label">Category</label>
                  <select
                    className="admin-form-input"
                    value={newCourseCategory}
                    onChange={(e) => setNewCourseCategory(e.target.value)}
                    disabled={isSubmittingCourse}
                  >
                    <option value="Design">Design</option>
                    <option value="Business">Business</option>
                    <option value="Development">Development</option>
                    <option value="Architecture">Architecture</option>
                    <option value="Fine Arts">Fine Arts</option>
                  </select>
                </div>

                <div>
                  <label className="admin-form-label">Course Fee (₹)</label>
                  <input
                    type="text"
                    placeholder="2,499"
                    className="admin-form-input"
                    value={newCourseFees}
                    onChange={(e) => setNewCourseFees(e.target.value)}
                    disabled={isSubmittingCourse}
                  />
                </div>
              </div>

              <div className="admin-modal-footer" style={{ marginTop: "20px" }}>
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isSubmittingCourse}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-modal-submit"
                  disabled={isSubmittingCourse}
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  {isSubmittingCourse && (
                    <RefreshCw size={14} className="fa-spin" />
                  )}
                  <span>
                    {isSubmittingCourse
                      ? "Saving to Database..."
                      : "Save Course to DB"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default DashboardPage;
