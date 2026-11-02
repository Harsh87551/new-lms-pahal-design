import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  CalendarCheck,
  Calendar,
  Search,
  RotateCw,
  Save,
  Check,
  X,
  Clock,
  ShieldCheck,
  Download,
  GraduationCap,
  Users,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI, crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./CoursesView.css";
import "./LmsAttendancePage.css";

// Diverse avatar badge color palette
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" },
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" },
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" },
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" },
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
  { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" },
  { bg: "#ecfeff", color: "#0e7490", border: "#a5f3fc" },
];

const getAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
};

export default function LmsAttendancePage() {
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [attendanceRemarks, setAttendanceRemarks] = useState({});
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedBatch, setSelectedBatch] = useState("all");
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'Present' | 'Absent' | 'Late' | 'Excused'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [isRecorded, setIsRecorded] = useState(false);
  const debouncedSearch = useDebounce(search, 300);

  // Load operational metadata (Courses and Batches) on mount
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const res = await crmAPI.getOperationalSettings();
        if (res.data?.success) {
          setCourses(res.data.courses || []);
          setBatches(res.data.batches || []);
        }
      } catch (err) {
        console.warn("Failed to load operational settings:", err);
      }
    };
    loadMetadata();
  }, []);

  // Filter batches based on selected course
  const availableBatches = useMemo(() => {
    if (selectedCourse === "all") return batches;
    return batches.filter((b) => {
      const matchCourseId = String(b.course) === String(selectedCourse);
      const matchPackage =
        (b.package || "").toLowerCase() === String(selectedCourse).toLowerCase();
      const courseObj = courses.find((c) => String(c.ID) === String(selectedCourse));
      const matchCourseName =
        courseObj &&
        ((b.package || "").toLowerCase() === courseObj.coursename.toLowerCase() ||
          String(b.course) === String(courseObj.ID));
      return matchCourseId || matchPackage || matchCourseName;
    });
  }, [batches, selectedCourse, courses]);

  // When course changes, adjust selectedBatch if not in filtered batches
  const handleCourseChange = (newCourse) => {
    setSelectedCourse(newCourse);
    if (newCourse !== "all") {
      const isValidBatch = availableBatches.some(
        (b) => String(b.ID) === String(selectedBatch)
      );
      if (!isValidBatch) setSelectedBatch("all");
    }
  };

  // Fetch Attendance Roster based on Course, Batch, and Date
  const fetchAttendanceRoster = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        class_date: selectedDate,
        batch_id: selectedBatch,
        course_id: selectedCourse,
      };

      const res = await lmsAPI.getAttendance(params);
      if (res.data?.success) {
        const list = res.data.students || [];
        setStudents(list);
        setIsRecorded(Boolean(res.data.summary?.is_recorded));

        // Populate local attendance records and remarks from DB response
        const recs = {};
        const rems = {};
        list.forEach((s) => {
          recs[s.student_id] = s.attendance_status || "Present";
          rems[s.student_id] = s.remarks || "";
        });
        setAttendanceRecords(recs);
        setAttendanceRemarks(rems);
      } else {
        setStudents([]);
        setAttendanceRecords({});
        setAttendanceRemarks({});
        setIsRecorded(false);
      }
    } catch (err) {
      console.error("Failed to load attendance roster:", err);
      showError("Failed to fetch student attendance roster.");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedBatch, selectedCourse]);

  // Refetch whenever Course, Batch, or Date changes
  useEffect(() => {
    fetchAttendanceRoster();
  }, [fetchAttendanceRoster]);

  // Filter students by debounced search and active status tab
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const q = debouncedSearch.toLowerCase().trim();
      const matchesSearch =
        q === "" ||
        (s.student_name && s.student_name.toLowerCase().includes(q)) ||
        (s.rollno && String(s.rollno).toLowerCase().includes(q)) ||
        (s.phonenumber && String(s.phonenumber).includes(q)) ||
        (s.course_name && s.course_name.toLowerCase().includes(q)) ||
        (s.batchname && s.batchname.toLowerCase().includes(q));

      const status = attendanceRecords[s.student_id] || "Present";
      const matchesTab = activeTab === "all" || status === activeTab;

      return matchesSearch && matchesTab;
    });
  }, [students, debouncedSearch, activeTab, attendanceRecords]);

  // Calculated Real-time Statistics
  const stats = useMemo(() => {
    const total = students.length;
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;

    students.forEach((s) => {
      const status = attendanceRecords[s.student_id] || "Present";
      if (status === "Present") present++;
      else if (status === "Absent") absent++;
      else if (status === "Late") late++;
      else if (status === "Excused") excused++;
    });

    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
    return { total, present, absent, late, excused, rate };
  }, [students, attendanceRecords]);

  // Date stepper handlers
  const handleDateStep = (days) => {
    const cur = new Date(selectedDate);
    cur.setDate(cur.getDate() + days);
    setSelectedDate(cur.toISOString().split("T")[0]);
  };

  const handleSetToday = () => {
    setSelectedDate(new Date().toISOString().split("T")[0]);
  };

  // Toggle student status
  const handleSetStatus = (studentId, status) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  // Update remarks
  const handleRemarksChange = (studentId, text) => {
    setAttendanceRemarks((prev) => ({
      ...prev,
      [studentId]: text,
    }));
  };

  // Mark all filtered or all roster
  const handleMarkAll = (status) => {
    const updated = { ...attendanceRecords };
    filteredStudents.forEach((s) => {
      updated[s.student_id] = status;
    });
    setAttendanceRecords(updated);
  };

  // Save Attendance to Backend
  const handleSaveAttendance = async () => {
    if (students.length === 0) {
      showWarning("No students found in the roster to record attendance for.");
      return;
    }

    setSaving(true);
    try {
      const payload = students.map((s) => ({
        student_id: s.student_id,
        student_name: s.student_name,
        batch_id: s.batchid || selectedBatch !== "all" ? selectedBatch : 1,
        course_id: selectedCourse !== "all" ? selectedCourse : null,
        status: attendanceRecords[s.student_id] || "Present",
        remarks: attendanceRemarks[s.student_id] || null,
      }));

      const res = await lmsAPI.markAttendance({
        batch_id: selectedBatch !== "all" ? selectedBatch : 1,
        course_id: selectedCourse !== "all" ? selectedCourse : null,
        class_date: selectedDate,
        date: selectedDate,
        records: payload,
        marked_by: "Faculty / Instructor",
      });

      if (res.data?.success) {
        showSuccess(
          `Attendance for ${payload.length} students recorded successfully.`
        );
        setIsRecorded(true);
        fetchAttendanceRoster();
      } else {
        showError(res.data?.message || "Failed to record attendance.");
      }
    } catch (err) {
      console.error("Save attendance error:", err);
      showError(err.response?.data?.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  // Export Attendance Report as CSV
  const handleExportCSV = () => {
    if (students.length === 0) {
      showWarning("No attendance records to export.");
      return;
    }

    let csv =
      "Roll No,Student Name,Email,Contact,Course,Batch,Date,Attendance Status,Track Record (%),Classes Attended,Remarks\n";
    students.forEach((s) => {
      const st = attendanceRecords[s.student_id] || "Present";
      const rem = attendanceRemarks[s.student_id] || "";
      csv += `"${s.rollno || ""}","${(s.student_name || "").replace(/"/g, '""')}","${s.email || ""}","${s.phonenumber || ""}","${s.course_name || ""}","${s.batchname || ""}","${selectedDate}","${st}","${s.attendance_percentage || 100}%","${s.attended_sessions || 0}/${s.total_sessions || 0}","${rem.replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `Attendance_${selectedDate}_Batch-${selectedBatch}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Header Actions
  const headerActions = (
    <div className="att-banner-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={handleExportCSV}
        title="Export Attendance Sheet as CSV"
      >
        <Download size={13} />
        <span>Export CSV</span>
      </button>

      <button
        type="button"
        className="btn-dash-refresh"
        onClick={fetchAttendanceRoster}
        title="Reload Attendance Roster"
      >
        <RotateCw size={13} className={loading ? "att-spinner" : ""} />
        <span>Reload</span>
      </button>

      <button
        type="button"
        className="btn-dash-create"
        onClick={handleSaveAttendance}
        disabled={saving || loading || students.length === 0}
      >
        <Save size={14} />
        <span>{saving ? "Saving..." : "Save Attendance"}</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={headerActions}>
      <div className="att-container">
        {/* Top Header Banner */}
        <div className="att-header-banner">
          <div className="att-banner-info">
            <div className="att-banner-icon">
              <CalendarCheck size={24} />
            </div>
            <div>
              <h1 className="att-banner-title">
                Student Attendance & Session Tracker
              </h1>
              <div className="att-banner-sub">
                Track attendance by student batches and courses • Live database sync & cumulative records
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {isRecorded ? (
              <span className="att-status-indicator att-status-recorded">
                <ShieldCheck size={14} />
                <span>Recorded in Database</span>
              </span>
            ) : (
              <span className="att-status-indicator att-status-draft">
                <AlertCircle size={14} />
                <span>Draft Session (Unsaved)</span>
              </span>
            )}
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="att-kpi-grid">
          <div className="att-kpi-card att-kpi-blue">
            <div className="att-kpi-top">
              <span className="att-kpi-label">TOTAL ROSTER</span>
              <span
                className="att-kpi-chip"
                style={{ background: "#eff6ff", color: "#1d4ed8" }}
              >
                Enrolled
              </span>
            </div>
            <div className="att-kpi-val">
              {stats.total}
              <span className="att-kpi-pct">Students</span>
            </div>
          </div>

          <div className="att-kpi-card att-kpi-green">
            <div className="att-kpi-top">
              <span className="att-kpi-label">PRESENT TODAY</span>
              <span
                className="att-kpi-chip"
                style={{ background: "#ecfdf5", color: "#047857" }}
              >
                {stats.total > 0
                  ? `${Math.round((stats.present / stats.total) * 100)}%`
                  : "0%"}
              </span>
            </div>
            <div className="att-kpi-val" style={{ color: "#047857" }}>
              {stats.present}
              <span className="att-kpi-pct">Attending</span>
            </div>
          </div>

          <div className="att-kpi-card att-kpi-red">
            <div className="att-kpi-top">
              <span className="att-kpi-label">ABSENT TODAY</span>
              <span
                className="att-kpi-chip"
                style={{ background: "#fef2f2", color: "#b91c1c" }}
              >
                {stats.total > 0
                  ? `${Math.round((stats.absent / stats.total) * 100)}%`
                  : "0%"}
              </span>
            </div>
            <div className="att-kpi-val" style={{ color: "#b91c1c" }}>
              {stats.absent}
              <span className="att-kpi-pct">Not Attending</span>
            </div>
          </div>

          <div className="att-kpi-card att-kpi-purple">
            <div className="att-kpi-top">
              <span className="att-kpi-label">ATTENDANCE RATE</span>
              <span
                className="att-kpi-chip"
                style={{ background: "#faf5ff", color: "#6b21a8" }}
              >
                Average
              </span>
            </div>
            <div className="att-kpi-val" style={{ color: "#6b21a8" }}>
              {stats.rate}%
              <span className="att-kpi-pct">
                ({stats.present + stats.late} of {stats.total})
              </span>
            </div>
          </div>
        </div>

        {/* Toolbar: Course, Batch, Date Pickers & Search */}
        <div className="att-toolbar">
          <div className="att-toolbar-primary">
            <div className="att-filters-group">
              {/* Course Selector */}
              <div className="att-filter-item">
                <span className="att-filter-label">Course:</span>
                <select
                  className="att-select"
                  value={selectedCourse}
                  onChange={(e) => handleCourseChange(e.target.value)}
                  style={{ minWidth: "170px" }}
                >
                  <option value="all">All Courses</option>
                  {courses.map((c) => (
                    <option key={c.ID} value={c.ID}>
                      {c.coursename}
                    </option>
                  ))}
                </select>
              </div>

              {/* Batch Selector */}
              <div className="att-filter-item">
                <span className="att-filter-label">Batch:</span>
                <select
                  className="att-select"
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  style={{ minWidth: "190px" }}
                >
                  <option value="all">
                    All Batches ({availableBatches.length})
                  </option>
                  {availableBatches.map((b) => (
                    <option key={b.ID} value={b.ID}>
                      {b.batchname}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Stepper */}
              <div className="att-filter-item">
                <span className="att-filter-label">Date:</span>
                <div className="att-date-stepper">
                  <button
                    type="button"
                    className="att-step-btn"
                    onClick={() => handleDateStep(-1)}
                    title="Previous Day"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="att-step-btn att-step-today"
                    onClick={handleSetToday}
                    title="Jump to Today"
                  >
                    Today
                  </button>
                  <input
                    type="date"
                    className="att-date-input"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    style={{ border: "none", padding: "4px 8px", background: "transparent" }}
                  />
                  <button
                    type="button"
                    className="att-step-btn"
                    onClick={() => handleDateStep(1)}
                    title="Next Day"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </div>

            {/* Student Search */}
            <div className="att-search-wrapper">
              <Search size={14} className="att-search-icon" />
              <input
                type="text"
                className="att-search-input"
                placeholder="Search by student, roll no, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Secondary Filter Tabs & Quick Action Buttons */}
          <div className="att-toolbar-secondary">
            <div className="att-status-tabs">
              <button
                type="button"
                className={`att-tab-btn ${activeTab === "all" ? "att-tab-active" : ""}`}
                onClick={() => setActiveTab("all")}
              >
                All Students
                <span className="att-tab-count">{students.length}</span>
              </button>
              <button
                type="button"
                className={`att-tab-btn ${activeTab === "Present" ? "att-tab-active" : ""}`}
                onClick={() => setActiveTab("Present")}
              >
                Present
                <span className="att-tab-count">{stats.present}</span>
              </button>
              <button
                type="button"
                className={`att-tab-btn ${activeTab === "Absent" ? "att-tab-active" : ""}`}
                onClick={() => setActiveTab("Absent")}
              >
                Absent
                <span className="att-tab-count">{stats.absent}</span>
              </button>
              <button
                type="button"
                className={`att-tab-btn ${activeTab === "Late" ? "att-tab-active" : ""}`}
                onClick={() => setActiveTab("Late")}
              >
                Late
                <span className="att-tab-count">{stats.late}</span>
              </button>
              <button
                type="button"
                className={`att-tab-btn ${activeTab === "Excused" ? "att-tab-active" : ""}`}
                onClick={() => setActiveTab("Excused")}
              >
                Excused
                <span className="att-tab-count">{stats.excused}</span>
              </button>
            </div>

            <div className="att-quick-actions">
              <button
                type="button"
                className="att-btn-mark-all-p"
                onClick={() => handleMarkAll("Present")}
                title="Mark all displayed students as Present"
              >
                <Check size={13} />
                <span>Mark All Present</span>
              </button>
              <button
                type="button"
                className="att-btn-mark-all-a"
                onClick={() => handleMarkAll("Absent")}
                title="Mark all displayed students as Absent"
              >
                <X size={13} />
                <span>Mark All Absent</span>
              </button>
            </div>
          </div>
        </div>

        {/* Attendance Roster Table */}
        <div className="att-table-card">
          <div className="att-table-responsive">
            <table className="att-table">
              <thead>
                <tr>
                  <th style={{ width: "40px", textAlign: "center" }}>#</th>
                  <th>Student Info</th>
                  <th>Roll / Code</th>
                  <th>Course & Batch</th>
                  <th style={{ width: "160px" }}>Cumulative Track Record</th>
                  <th style={{ width: "240px", textAlign: "center" }}>
                    Attendance for {selectedDate}
                  </th>
                  <th style={{ width: "180px" }}>Session Remarks</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="att-state-box">
                        <div className="att-spinner" />
                        <span style={{ fontWeight: "600" }}>
                          Loading attendance records for batch and course...
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="att-state-box">
                        <Users size={36} style={{ color: "#cbd5e1", marginBottom: "8px" }} />
                        <div style={{ fontWeight: "700", color: "#334155" }}>
                          No students found
                        </div>
                        <div style={{ fontSize: "12px", color: "#64748b", marginTop: "3px" }}>
                          No enrolled students match the selected Course, Batch, or Search filter.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s, idx) => {
                    const avatarStyle = getAvatarStyle(s.student_name, s.student_id);
                    const currentStatus =
                      attendanceRecords[s.student_id] || "Present";
                    const remarksVal = attendanceRemarks[s.student_id] || "";
                    const pct = s.attendance_percentage ?? 100;
                    const attended = s.attended_sessions ?? 0;
                    const totalSessions = s.total_sessions ?? 0;

                    const pctClass =
                      pct >= 75
                        ? "att-track-pct-high"
                        : pct >= 60
                        ? "att-track-pct-mid"
                        : "att-track-pct-low";

                    const barClass =
                      pct >= 75
                        ? "att-bar-green"
                        : pct >= 60
                        ? "att-bar-amber"
                        : "att-bar-red";

                    return (
                      <tr key={s.student_id}>
                        {/* Index */}
                        <td
                          style={{
                            textAlign: "center",
                            color: "#94a3b8",
                            fontWeight: "600",
                            fontSize: "12px",
                          }}
                        >
                          {idx + 1}
                        </td>

                        {/* Student Details */}
                        <td>
                          <div className="att-student-cell">
                            <div
                              className="att-avatar"
                              style={{
                                background: avatarStyle.bg,
                                color: avatarStyle.color,
                                border: `1px solid ${avatarStyle.border}`,
                              }}
                            >
                              {(s.student_name || "S").charAt(0).toUpperCase()}
                            </div>
                            <div className="att-student-details">
                              <span className="att-student-name">
                                {s.student_name}
                              </span>
                              <div className="att-student-meta">
                                {s.phonenumber && <span>{s.phonenumber}</span>}
                                {s.phonenumber && s.email && <span>•</span>}
                                {s.email && <span>{s.email}</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Roll No */}
                        <td>
                          <span
                            style={{
                              background: "#f1f5f9",
                              color: "#334155",
                              padding: "2px 7px",
                              borderRadius: "6px",
                              fontSize: "12px",
                              fontWeight: "700",
                              fontFamily: "monospace",
                            }}
                          >
                            {s.rollno || `#${s.student_id}`}
                          </span>
                        </td>

                        {/* Course & Batch */}
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <span className="att-badge-course">
                              <GraduationCap size={12} />
                              <span>{s.course_name || "General Design"}</span>
                            </span>
                            <span className="att-badge-batch">
                              <Users size={12} />
                              <span>{s.batchname || "Main Batch"}</span>
                            </span>
                          </div>
                        </td>

                        {/* Cumulative Track Record */}
                        <td>
                          <div className="att-track-cell">
                            <div className="att-track-stats">
                              <span className={`att-track-pct ${pctClass}`}>
                                {pct}%
                              </span>
                              <span className="att-track-fraction">
                                {totalSessions > 0
                                  ? `${attended}/${totalSessions} classes`
                                  : "New student"}
                              </span>
                            </div>
                            <div className="att-progress-bg">
                              <div
                                className={`att-progress-bar ${barClass}`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Today's Attendance Marking Status */}
                        <td style={{ textAlign: "center" }}>
                          <div className="att-status-buttons">
                            <button
                              type="button"
                              className={`att-status-btn ${
                                currentStatus === "Present"
                                  ? "att-status-btn-p-active"
                                  : ""
                              }`}
                              onClick={() =>
                                handleSetStatus(s.student_id, "Present")
                              }
                              title="Mark Present"
                            >
                              <Check size={12} />
                              <span>Present</span>
                            </button>

                            <button
                              type="button"
                              className={`att-status-btn ${
                                currentStatus === "Absent"
                                  ? "att-status-btn-a-active"
                                  : ""
                              }`}
                              onClick={() =>
                                handleSetStatus(s.student_id, "Absent")
                              }
                              title="Mark Absent"
                            >
                              <X size={12} />
                              <span>Absent</span>
                            </button>

                            <button
                              type="button"
                              className={`att-status-btn ${
                                currentStatus === "Late"
                                  ? "att-status-btn-l-active"
                                  : ""
                              }`}
                              onClick={() =>
                                handleSetStatus(s.student_id, "Late")
                              }
                              title="Mark Late"
                            >
                              <Clock size={12} />
                              <span>Late</span>
                            </button>

                            <button
                              type="button"
                              className={`att-status-btn ${
                                currentStatus === "Excused"
                                  ? "att-status-btn-e-active"
                                  : ""
                              }`}
                              onClick={() =>
                                handleSetStatus(s.student_id, "Excused")
                              }
                              title="Mark Excused"
                            >
                              <span>Excused</span>
                            </button>
                          </div>
                        </td>

                        {/* Remarks */}
                        <td>
                          <input
                            type="text"
                            className="att-remarks-input"
                            placeholder="Add remark..."
                            value={remarksVal}
                            onChange={(e) =>
                              handleRemarksChange(s.student_id, e.target.value)
                            }
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
