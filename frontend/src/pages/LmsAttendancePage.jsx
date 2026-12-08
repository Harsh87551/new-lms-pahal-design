import React, { useState, useEffect, useMemo, useCallback } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import {
  CalendarCheck,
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
  AlertCircle,
  Building,
  Video,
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
  const [branches, setBranches] = useState([]);
  const [scheduledClass, setScheduledClass] = useState(null);

  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedBatch, setSelectedBatch] = useState("all");
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'Present' | 'Absent' | 'Late' | 'Excused'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [search, setSearch] = useState("");
  const [isRecorded, setIsRecorded] = useState(false);
  const debouncedSearch = useDebounce(search, 300);

  // Load operational metadata (Courses, Batches, Branches) on mount
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [res, lmsRes] = await Promise.all([
          crmAPI.getOperationalSettings(),
          lmsAPI.getCourses().catch(() => null),
        ]);
        if (lmsRes?.data?.success && Array.isArray(lmsRes.data.courses)) {
          setCourses(lmsRes.data.courses);
        } else if (res.data?.success) {
          setCourses(res.data.courses || []);
        }
        if (res.data?.success) {
          setBatches(res.data.batches || []);
          setBranches(res.data.branches || []);
        }
      } catch (err) {
        console.warn("Failed to load operational settings:", err);
      }
    };
    loadMetadata();
  }, []);

  // Filter batches based on selected course and branch
  const availableBatches = useMemo(() => {
    return batches.filter((b) => {
      if (selectedCourse !== "all") {
        const matchCourseId = String(b.course) === String(selectedCourse);
        const matchPackage =
          (b.package || "").toLowerCase() === String(selectedCourse).toLowerCase();
        const courseObj = courses.find((c) => String(c.ID) === String(selectedCourse));
        const matchCourseName =
          courseObj &&
          ((b.package || "").toLowerCase() === courseObj.coursename.toLowerCase() ||
            String(b.course) === String(courseObj.ID));
        if (!matchCourseId && !matchPackage && !matchCourseName) return false;
      }
      if (selectedBranch !== "all") {
        const matchBranch =
          String(b.center_name || "").toLowerCase() === String(selectedBranch).toLowerCase() ||
          String(b.branchid || "") === String(selectedBranch);
        if (!matchBranch) return false;
      }
      return true;
    });
  }, [batches, selectedCourse, selectedBranch, courses]);

  // Adjust batch if no longer valid when course or branch changes
  const handleCourseChange = (newCourse) => {
    setSelectedCourse(newCourse);
    setSelectedBatch("all");
  };

  const handleBranchChange = (newBranch) => {
    setSelectedBranch(newBranch);
    setSelectedBatch("all");
  };

  // Fetch Attendance Roster based on Course, Batch, Branch, and Date
  const fetchAttendanceRoster = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        class_date: selectedDate,
        batch_id: selectedBatch,
        course_id: selectedCourse,
        branch_id: selectedBranch,
      };

      const res = await lmsAPI.getAttendance(params);
      if (res.data?.success) {
        const list = res.data.students || [];
        setStudents(list);
        setIsRecorded(Boolean(res.data.summary?.is_recorded));
        setScheduledClass(res.data.scheduledClass || null);

        // Populate local attendance records and remarks from DB response
        const recs = {};
        const rems = {};
        list.forEach((s) => {
          recs[s.student_id] = s.attendance_status || (res.data.summary?.is_recorded ? "Present" : "Present");
          rems[s.student_id] = s.remarks || "";
        });
        setAttendanceRecords(recs);
        setAttendanceRemarks(rems);
        setHasUnsavedChanges(false);
      } else {
        setStudents([]);
        setAttendanceRecords({});
        setAttendanceRemarks({});
        setIsRecorded(false);
        setScheduledClass(null);
      }
    } catch (err) {
      console.error("Failed to load attendance roster:", err);
      showError("Failed to fetch student attendance roster.");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedBatch, selectedCourse, selectedBranch]);

  // Refetch whenever Course, Batch, Branch, or Date changes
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
        (s.email && s.email.toLowerCase().includes(q)) ||
        (s.coursename && s.coursename.toLowerCase().includes(q)) ||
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
    setHasUnsavedChanges(true);
  };

  // Update remarks
  const handleRemarksChange = (studentId, text) => {
    setAttendanceRemarks((prev) => ({
      ...prev,
      [studentId]: text,
    }));
    setHasUnsavedChanges(true);
  };

  // Mark all filtered students
  const handleMarkAll = (status) => {
    const updated = { ...attendanceRecords };
    filteredStudents.forEach((s) => {
      updated[s.student_id] = status;
    });
    setAttendanceRecords(updated);
    setHasUnsavedChanges(true);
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
        batch_id: s.batchid || (selectedBatch !== "all" ? selectedBatch : 1),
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
        setHasUnsavedChanges(false);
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
      "SN,Roll No,Student Name,Email,Contact,Course,Batch,Center,Date,Status,Track Record (%),Sessions Attended,Remarks\n";
    students.forEach((s, idx) => {
      const st = attendanceRecords[s.student_id] || "Present";
      const rem = attendanceRemarks[s.student_id] || "";
      csv += `"${idx + 1}","${s.rollno || '#' + s.student_id}","${(s.student_name || "").replace(/"/g, '""')}","${s.email || ""}","${s.phonenumber || ""}","${s.coursename || ""}","${s.batchname || ""}","${s.branch || ""}","${selectedDate}","${st}","${s.attendance_percentage ?? 100}%","${s.attended_sessions ?? 0}/${s.total_sessions ?? 0}","${rem.replace(/"/g, '""')}"\n`;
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

  // Header Actions for AdminLayout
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
        <RotateCw size={13} className={loading ? "att-spinner-small" : ""} />
        <span>Reload</span>
      </button>

      <button
        type="button"
        className={`btn-dash-create ${hasUnsavedChanges ? "btn-pulse-save" : ""}`}
        onClick={handleSaveAttendance}
        disabled={saving || loading || students.length === 0}
      >
        <Save size={14} />
        <span>{saving ? "Saving..." : hasUnsavedChanges ? "Save Changes *" : "Save Attendance"}</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={headerActions}>
      <div className="att-container">
        {/* Compact Header & Status Strip */}
        <div className="att-compact-header">
          <div className="att-header-left">
            <div className="att-header-icon">
              <CalendarCheck size={18} />
            </div>
            <div>
              <div className="att-page-title">
                Student Attendance & Session Tracker
              </div>
              <div className="att-page-sub">
                Live attendance console • Dynamic batch tracking & cumulative records
              </div>
            </div>
          </div>

          <div className="att-header-right">
            {scheduledClass && (
              <span className="att-class-chip" title={`Live Session: ${scheduledClass.classname}`}>
                <Video size={12} />
                <span>{scheduledClass.classname} ({scheduledClass.starttime || "10:00 AM"})</span>
              </span>
            )}
            {isRecorded ? (
              <span className="att-status-indicator att-status-recorded">
                <ShieldCheck size={13} />
                <span>Recorded</span>
              </span>
            ) : (
              <span className="att-status-indicator att-status-draft">
                <AlertCircle size={13} />
                <span>Draft Session</span>
              </span>
            )}
            {hasUnsavedChanges && (
              <span className="att-unsaved-badge">
                ● Unsaved Changes
              </span>
            )}
          </div>
        </div>

        {/* Compact Single-Row KPI Stats Bar */}
        <div className="att-compact-kpis">
          <div className="att-kpi-item att-kpi-blue">
            <span className="att-kpi-k">Total Enrolled</span>
            <span className="att-kpi-v">{stats.total}</span>
          </div>

          <div className="att-kpi-divider" />

          <div className="att-kpi-item att-kpi-green">
            <span className="att-kpi-k">Present</span>
            <div className="att-kpi-val-group">
              <span className="att-kpi-v text-green">{stats.present}</span>
              <span className="att-kpi-pct-chip chip-green">
                {stats.total > 0 ? `${Math.round((stats.present / stats.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>

          <div className="att-kpi-divider" />

          <div className="att-kpi-item att-kpi-red">
            <span className="att-kpi-k">Absent</span>
            <div className="att-kpi-val-group">
              <span className="att-kpi-v text-red">{stats.absent}</span>
              <span className="att-kpi-pct-chip chip-red">
                {stats.total > 0 ? `${Math.round((stats.absent / stats.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>

          <div className="att-kpi-divider" />

          <div className="att-kpi-item att-kpi-amber">
            <span className="att-kpi-k">Late</span>
            <div className="att-kpi-val-group">
              <span className="att-kpi-v text-amber">{stats.late}</span>
              <span className="att-kpi-pct-chip chip-amber">
                {stats.total > 0 ? `${Math.round((stats.late / stats.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>

          <div className="att-kpi-divider" />

          <div className="att-kpi-item att-kpi-purple">
            <span className="att-kpi-k">Avg Rate</span>
            <span className="att-kpi-v text-purple">{stats.rate}%</span>
          </div>
        </div>

        {/* Compact Filters & Controls Toolbar */}
        <div className="att-compact-toolbar">
          <div className="att-toolbar-row">
            {/* Center / Branch Filter */}
            <div className="att-filter-col">
              <label>Center:</label>
              <Select
                options={[
                  { value: "all", label: `All Centres (${branches.length})` },
                  ...branches.map((b) => ({
                    value: b.branchname || b.ID,
                    label: b.branchname,
                  })),
                ]}
                value={
                  selectedBranch === "all"
                    ? { value: "all", label: `All Centres (${branches.length})` }
                    : {
                        value: selectedBranch,
                        label:
                          branches.find((b) => (b.branchname || b.ID) === selectedBranch)
                            ?.branchname || selectedBranch,
                      }
                }
                onChange={(opt) => handleBranchChange(opt?.value || "all")}
                isSearchable
                styles={{
                  ...standard38SelectStyles,
                  control: (base, state) => ({
                    ...standard38SelectStyles.control(base, state),
                    minWidth: "165px",
                  }),
                }}
              />
            </div>

            {/* Course Filter */}
            <div className="att-filter-col">
              <label>Course:</label>
              <Select
                options={[
                  { value: "all", label: `All Courses (${courses.length})` },
                  ...courses.map((c) => ({
                    value: String(c.ID),
                    label: c.coursename,
                  })),
                ]}
                value={
                  selectedCourse === "all"
                    ? { value: "all", label: `All Courses (${courses.length})` }
                    : {
                        value: String(selectedCourse),
                        label:
                          courses.find((c) => String(c.ID) === String(selectedCourse))
                            ?.coursename || String(selectedCourse),
                      }
                }
                onChange={(opt) => handleCourseChange(opt?.value || "all")}
                isSearchable
                styles={{
                  ...standard38SelectStyles,
                  control: (base, state) => ({
                    ...standard38SelectStyles.control(base, state),
                    minWidth: "175px",
                  }),
                }}
              />
            </div>

            {/* Batch Filter */}
            <div className="att-filter-col">
              <label>Batch:</label>
              <Select
                options={[
                  { value: "all", label: `All Batches (${availableBatches.length})` },
                  ...availableBatches.map((b) => ({
                    value: String(b.ID),
                    label: b.batchname,
                  })),
                ]}
                value={
                  selectedBatch === "all"
                    ? { value: "all", label: `All Batches (${availableBatches.length})` }
                    : {
                        value: String(selectedBatch),
                        label:
                          availableBatches.find((b) => String(b.ID) === String(selectedBatch))
                            ?.batchname || String(selectedBatch),
                      }
                }
                onChange={(opt) => setSelectedBatch(opt?.value || "all")}
                isSearchable
                styles={{
                  ...standard38SelectStyles,
                  control: (base, state) => ({
                    ...standard38SelectStyles.control(base, state),
                    minWidth: "175px",
                  }),
                }}
              />
            </div>

            {/* Date Stepper */}
            <div className="att-filter-col">
              <label>Date:</label>
              <div className="att-date-stepper-compact">
                <button
                  type="button"
                  className="att-step-btn-c"
                  onClick={() => handleDateStep(-1)}
                  title="Previous Day"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  className="att-step-today-c"
                  onClick={handleSetToday}
                  title="Jump to Today"
                >
                  Today
                </button>
                <input
                  type="date"
                  className="att-date-picker-c"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
                <button
                  type="button"
                  className="att-step-btn-c"
                  onClick={() => handleDateStep(1)}
                  title="Next Day"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="att-search-col">
              <div className="att-search-box-c">
                <Search size={13} className="att-search-ico" />
                <input
                  type="text"
                  placeholder="Search student, roll, phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button type="button" className="att-clear-btn" onClick={() => setSearch("")}>
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sub Toolbar: Status Tabs & Quick Mark Buttons */}
          <div className="att-toolbar-sub">
            <div className="att-tabs-compact">
              <button
                type="button"
                className={`att-tab-c ${activeTab === "all" ? "att-tab-c-active" : ""}`}
                onClick={() => setActiveTab("all")}
              >
                All <span className="att-count-badge">{students.length}</span>
              </button>
              <button
                type="button"
                className={`att-tab-c ${activeTab === "Present" ? "att-tab-c-active" : ""}`}
                onClick={() => setActiveTab("Present")}
              >
                Present <span className="att-count-badge badge-p">{stats.present}</span>
              </button>
              <button
                type="button"
                className={`att-tab-c ${activeTab === "Absent" ? "att-tab-c-active" : ""}`}
                onClick={() => setActiveTab("Absent")}
              >
                Absent <span className="att-count-badge badge-a">{stats.absent}</span>
              </button>
              <button
                type="button"
                className={`att-tab-c ${activeTab === "Late" ? "att-tab-c-active" : ""}`}
                onClick={() => setActiveTab("Late")}
              >
                Late <span className="att-count-badge badge-l">{stats.late}</span>
              </button>
              <button
                type="button"
                className={`att-tab-c ${activeTab === "Excused" ? "att-tab-c-active" : ""}`}
                onClick={() => setActiveTab("Excused")}
              >
                Excused <span className="att-count-badge badge-e">{stats.excused}</span>
              </button>
            </div>

            <div className="att-bulk-actions">
              <button
                type="button"
                className="att-bulk-btn btn-bulk-present"
                onClick={() => handleMarkAll("Present")}
                title="Mark all displayed students as Present"
              >
                <Check size={12} />
                <span>Mark All Present</span>
              </button>
              <button
                type="button"
                className="att-bulk-btn btn-bulk-absent"
                onClick={() => handleMarkAll("Absent")}
                title="Mark all displayed students as Absent"
              >
                <X size={12} />
                <span>Mark All Absent</span>
              </button>
            </div>
          </div>
        </div>

        {/* Status Legend Pill Bar */}
        <div className="att-legend-header-bar">
          <div className="att-legend-container">
            <span className="att-legend-title">STATUS:</span>
            <span className="att-legend-item">
              <span className="att-legend-dot" style={{ backgroundColor: "#10b981" }} /> Present
            </span>
            <span className="att-legend-item">
              <span className="att-legend-dot" style={{ backgroundColor: "#ef4444" }} /> Absent
            </span>
            <span className="att-legend-item">
              <span className="att-legend-dot" style={{ backgroundColor: "#f59e0b" }} /> Late
            </span>
            <span className="att-legend-item">
              <span className="att-legend-dot" style={{ backgroundColor: "#0284c7" }} /> Excused
            </span>
          </div>

          <div className="att-legend-summary">
            Showing <b>{filteredStudents.length}</b> of <b>{students.length}</b> Students
          </div>
        </div>

        {/* Compact Attendance Roster Table */}
        <div className="att-compact-table-card">
          <div className="global-table-topbar">
            <div className="global-topbar-left">
              <button
                type="button"
                className="global-topbar-close"
                onClick={() => {
                  setSearch("");
                  setSelectedCourse("all");
                  setSelectedBatch("all");
                  setSelectedBranch("all");
                }}
                title="Reset filters"
              >
                ✕
              </button>
              <button
                type="button"
                className="global-dot-active"
                title="Active Students"
              />
              <button
                type="button"
                className="global-dot-inactive"
                title="Inactive / Absent"
              />
              <span className="global-record-count">
                Record = <b>{filteredStudents.length}</b>
              </span>
            </div>
          </div>
          <div className="att-table-responsive">
            <table className="att-compact-table">
              <thead>
                <tr>
                  <th style={{ width: "42px", textAlign: "center" }}>#</th>
                  <th style={{ width: "115px" }}>Roll / Code</th>
                  <th style={{ minWidth: "220px" }}>Student Details</th>
                  <th style={{ width: "180px" }}>Course & Batch</th>
                  <th style={{ width: "140px" }}>Cumulative Track</th>
                  <th style={{ width: "180px", textAlign: "center" }}>
                    Attendance for {selectedDate}
                  </th>
                  <th style={{ width: "180px" }}>Session Remarks</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="att-state-box-c">
                        <div className="att-spinner-c" />
                        <span>Loading live student attendance records from MySQL database...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="att-state-box-c">
                        <Users size={28} style={{ color: "#94a3b8", marginBottom: "4px" }} />
                        <div style={{ fontWeight: 600, color: "#334155" }}>
                          No students found
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                          No enrolled students match the selected Course, Batch, Center, or Search filter.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s, idx) => {
                    const avatarStyle = getAvatarStyle(s.student_name, s.student_id);
                    const currentStatus = attendanceRecords[s.student_id] || "Present";
                    const remarksVal = attendanceRemarks[s.student_id] || "";
                    const pct = s.attendance_percentage !== undefined ? Number(s.attendance_percentage) : 100;
                    const attended = s.attended_sessions !== undefined ? Number(s.attended_sessions) : 0;
                    const totalSessions = s.total_sessions !== undefined ? Number(s.total_sessions) : 0;

                    // Strip color matching CRM / LMS status
                    const stripColor =
                      currentStatus === "Present"
                        ? "#10b981"
                        : currentStatus === "Absent"
                        ? "#ef4444"
                        : currentStatus === "Late"
                        ? "#f59e0b"
                        : currentStatus === "Excused"
                        ? "#0284c7"
                        : "#94a3b8";

                    const pctClass =
                      pct >= 75
                        ? "text-green"
                        : pct >= 60
                        ? "text-amber"
                        : "text-red";

                    const barClass =
                      pct >= 75
                        ? "bg-green"
                        : pct >= 60
                        ? "bg-amber"
                        : "bg-red";

                    return (
                      <tr key={s.student_id || idx} className="att-row-compact">
                        {/* Column 1: Index + Status Strip */}
                        <td className="col-idx-c">
                          <span
                            className="att-row-status-strip"
                            style={{ backgroundColor: stripColor }}
                            title={`Status: ${currentStatus}`}
                          />
                          <b>{idx + 1}</b>
                        </td>

                        {/* Column 2: Roll / Code */}
                        <td className="col-roll-c">
                          <span className="att-roll-badge">
                            {s.rollno || `#${s.student_id}`}
                          </span>
                        </td>

                        {/* Column 3: Student Details */}
                        <td className="col-student-c">
                          <div className="att-student-inline">
                            <div
                              className="att-avatar-c"
                              style={{
                                background: avatarStyle.bg,
                                color: avatarStyle.color,
                                border: `1px solid ${avatarStyle.border}`,
                              }}
                            >
                              {(s.student_name || "S").charAt(0).toUpperCase()}
                            </div>
                            <div className="att-student-text">
                              <span className="att-name-c">{s.student_name}</span>
                              <div className="att-sub-c">
                                {s.phonenumber && <span>{s.phonenumber}</span>}
                                {s.phonenumber && s.email && <span>•</span>}
                                {s.email && <span className="att-email-c">{s.email}</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 4: Course & Batch */}
                        <td className="col-batch-c">
                          <div className="att-batch-stack">
                            <span className="att-chip-batch" title={s.batchname || "Main Batch"}>
                              <Users size={11} />
                              <span>{s.batchname || "Main Batch"}</span>
                            </span>
                            {s.coursename && (
                              <span className="att-chip-course" title={s.coursename}>
                                <GraduationCap size={11} />
                                <span>{s.coursename}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Column 5: Cumulative Track Record */}
                        <td className="col-track-c">
                          <div className="att-track-mini">
                            <div className="att-track-header">
                              <span className={`att-track-pct ${pctClass}`}>
                                {pct}%
                              </span>
                              <span className="att-track-fraction">
                                {totalSessions > 0 ? `${attended}/${totalSessions}` : "New"}
                              </span>
                            </div>
                            <div className="att-bar-bg-c">
                              <div
                                className={`att-bar-fill-c ${barClass}`}
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Column 6: Attendance Status Segmented Toggle */}
                        <td className="col-status-c">
                          <div className="att-toggle-segment">
                            <button
                              type="button"
                              className={`att-seg-btn btn-p ${currentStatus === "Present" ? "active-p" : ""}`}
                              onClick={() => handleSetStatus(s.student_id, "Present")}
                              title="Mark Present"
                            >
                              P
                            </button>
                            <button
                              type="button"
                              className={`att-seg-btn btn-a ${currentStatus === "Absent" ? "active-a" : ""}`}
                              onClick={() => handleSetStatus(s.student_id, "Absent")}
                              title="Mark Absent"
                            >
                              A
                            </button>
                            <button
                              type="button"
                              className={`att-seg-btn btn-l ${currentStatus === "Late" ? "active-l" : ""}`}
                              onClick={() => handleSetStatus(s.student_id, "Late")}
                              title="Mark Late"
                            >
                              L
                            </button>
                            <button
                              type="button"
                              className={`att-seg-btn btn-e ${currentStatus === "Excused" ? "active-e" : ""}`}
                              onClick={() => handleSetStatus(s.student_id, "Excused")}
                              title="Mark Excused"
                            >
                              E
                            </button>
                          </div>
                        </td>

                        {/* Column 7: Remarks */}
                        <td className="col-remarks-c">
                          <input
                            type="text"
                            className="att-input-remarks-c"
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
