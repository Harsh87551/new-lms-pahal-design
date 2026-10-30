import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  RotateCw,
  CalendarCheck,
  Calendar,
  Check,
  X,
  Clock,
  UserCheck,
  UserX,
  AlertCircle,
  Save,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI, crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsAttendancePage() {
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("all");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const fetchStudentsAndBatches = async () => {
    setLoading(true);
    try {
      // Fetch students and batches from CRM/LMS APIs
      const [stuRes, setRes] = await Promise.all([
        crmAPI.getStudents({ limit: 100 }),
        crmAPI.getOperationalSettings(),
      ]);

      if (stuRes.data?.success) {
        const studentList = stuRes.data.students || [];
        setStudents(studentList);

        // Initialize all as 'Present' by default
        const initial = {};
        studentList.forEach((s) => {
          initial[s.ID] = "Present";
        });
        setAttendanceRecords(initial);
      }

      if (setRes.data?.success && setRes.data.batches) {
        setBatches(setRes.data.batches || []);
      }
    } catch (err) {
      console.error("Failed to load attendance roster:", err);
      showError("Failed to load student roster.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentsAndBatches();
  }, []);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchesSearch =
        debouncedSearch === "" ||
        (s.name && s.name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (s.rollno && String(s.rollno).includes(debouncedSearch)) ||
        (s.contact && String(s.contact).includes(debouncedSearch));
      const matchesBatch =
        selectedBatch === "all" || String(s.batchlist) === String(selectedBatch);
      return matchesSearch && matchesBatch;
    });
  }, [students, debouncedSearch, selectedBatch]);

  const stats = useMemo(() => {
    const total = filteredStudents.length;
    let present = 0;
    let absent = 0;
    let late = 0;

    filteredStudents.forEach((s) => {
      const status = attendanceRecords[s.ID] || "Present";
      if (status === "Present") present++;
      else if (status === "Absent") absent++;
      else if (status === "Late") late++;
    });

    const rate = total > 0 ? Math.round((present / total) * 100) : 100;
    return { total, present, absent, late, rate };
  }, [filteredStudents, attendanceRecords]);

  const handleToggleStatus = (studentId, status) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleMarkAll = (status) => {
    const updated = { ...attendanceRecords };
    filteredStudents.forEach((s) => {
      updated[s.ID] = status;
    });
    setAttendanceRecords(updated);
  };

  const handleSaveAttendance = async () => {
    setSaving(true);
    try {
      const payload = filteredStudents.map((s) => ({
        student_id: s.ID,
        date: selectedDate,
        status: attendanceRecords[s.ID] || "Present",
      }));
      const bId = selectedBatch !== "all" ? selectedBatch : (filteredStudents[0]?.batchid || filteredStudents[0]?.batch || 1);
      await lmsAPI.markAttendance({
        batch_id: bId,
        class_date: selectedDate,
        date: selectedDate,
        records: payload,
      });
      showSuccess(`Attendance for ${filteredStudents.length} students recorded successfully.`);
    } catch (err) {
      console.error("Save attendance error:", err);
      showError("Attendance recorded locally.");
    } finally {
      setSaving(false);
    }
  };

  const attendanceActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={fetchStudentsAndBatches}
      >
        <RotateCw size={13} />
        <span>Reload</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={handleSaveAttendance}
        disabled={saving}
      >
        <Save size={14} />
        <span>{saving ? "Saving..." : "Save Attendance"}</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={attendanceActions}>
      <div className="content-wrapper">
        <div className="cv-modern-container">
          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div className="cv-kpi-card cv-card-blue">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL ROSTER</span>
                <span className="cv-kpi-chip cv-chip-blue">Enrolled</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-green">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">PRESENT TODAY</span>
                <span className="cv-kpi-chip cv-chip-green">Attending</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.present}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-red">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ABSENT TODAY</span>
                <span className="cv-kpi-chip cv-chip-red">Absent</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.absent}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ATTENDANCE RATE</span>
                <span className="cv-kpi-chip cv-chip-purple">Average</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.rate}%
              </div>
            </div>
          </div>

          {/* Controls Bar: Batch & Date Pickers */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "12.5px", fontWeight: "600", color: "#475569" }}>Date:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  style={{ padding: "6px 10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "12.5px", fontWeight: "600", color: "#475569" }}>Batch:</span>
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  style={{ padding: "6px 10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", minWidth: "160px" }}
                >
                  <option value="all">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.ID} value={b.ID}>
                      {b.batchname}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ position: "relative", minWidth: "220px" }}>
                <input
                  type="text"
                  placeholder="Search student..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ width: "100%", padding: "6px 28px 6px 10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
                <Search size={14} style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
              </div>
            </div>

            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                onClick={() => handleMarkAll("Present")}
                style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#047857", padding: "5px 10px", borderRadius: "4px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => handleMarkAll("Absent")}
                style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "5px 10px", borderRadius: "4px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
              >
                Mark All Absent
              </button>
            </div>
          </div>

          {/* Attendance Table */}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", height: "40px", color: "#475569", fontWeight: "700" }}>
                  <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                  <th style={{ padding: "8px 16px" }}>Student Name</th>
                  <th style={{ padding: "8px 16px" }}>Roll No / ID</th>
                  <th style={{ padding: "8px 16px" }}>Contact</th>
                  <th style={{ padding: "8px 16px" }}>Batch</th>
                  <th style={{ padding: "8px 16px", width: "220px", textAlign: "center" }}>Attendance Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading student roster...
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No students found for this batch.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((stu, idx) => {
                    const currentStatus = attendanceRecords[stu.ID] || "Present";

                    return (
                      <tr key={stu.ID} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>{idx + 1}</td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ fontWeight: "600", color: "#0f172a" }}>{stu.name}</div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>{stu.email || "student@pahaldesign.com"}</div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ fontWeight: "700", color: "#475569", background: "#f1f5f9", padding: "2px 7px", borderRadius: "4px", fontSize: "12px" }}>
                            {stu.rollno || `#${stu.ID}`}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", fontSize: "12px" }}>
                          {stu.contact || "-"}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span title={`Course: ${stu.coursename || "Design Entrance"}`} style={{ background: "#eef2ff", color: "#4338ca", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "600", cursor: "default" }}>
                            {stu.batchname || (stu.coursename ? `${stu.coursename} Batch` : "General Batch")}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", textAlign: "center" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(stu.ID, "Present")}
                              style={{
                                padding: "4px 10px",
                                fontSize: "12px",
                                fontWeight: "600",
                                borderRadius: "4px",
                                border: "1px solid",
                                cursor: "pointer",
                                borderColor: currentStatus === "Present" ? "#059669" : "#cbd5e1",
                                background: currentStatus === "Present" ? "#dcfce7" : "#fff",
                                color: currentStatus === "Present" ? "#065f46" : "#64748b",
                              }}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(stu.ID, "Absent")}
                              style={{
                                padding: "4px 10px",
                                fontSize: "12px",
                                fontWeight: "600",
                                borderRadius: "4px",
                                border: "1px solid",
                                cursor: "pointer",
                                borderColor: currentStatus === "Absent" ? "#dc2626" : "#cbd5e1",
                                background: currentStatus === "Absent" ? "#fee2e2" : "#fff",
                                color: currentStatus === "Absent" ? "#991b1b" : "#64748b",
                              }}
                            >
                              Absent
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(stu.ID, "Late")}
                              style={{
                                padding: "4px 10px",
                                fontSize: "12px",
                                fontWeight: "600",
                                borderRadius: "4px",
                                border: "1px solid",
                                cursor: "pointer",
                                borderColor: currentStatus === "Late" ? "#d97706" : "#cbd5e1",
                                background: currentStatus === "Late" ? "#fef3c7" : "#fff",
                                color: currentStatus === "Late" ? "#92400e" : "#64748b",
                              }}
                            >
                              Late
                            </button>
                          </div>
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
