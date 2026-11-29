import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { CalendarCheck, CheckCircle2, XCircle, Clock } from "lucide-react";

const AttendancePage = () => {
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        const res = await API.get("/attendance");
        if (res.data.success) {
          setAttendance(res.data);
        }
      } catch (err) {
        console.error("Attendance error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAttendance();
  }, []);

  const stats = attendance?.stats || {};
  const records = attendance?.records || [];

  return (
    <>
      <Header
        title="Attendance Records"
        subtitle="Track your class presence, dates, and session remarks"
      />

      <div className="page-body">
        {/* Stats Row */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">TOTAL CLASSES</span>
              <div className="kpi-icon icon-blue">
                <CalendarCheck size={20} />
              </div>
            </div>
            <div className="kpi-val">{stats.totalClasses || 0}</div>
            <div className="kpi-sub">Conducted till date</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">PRESENT</span>
              <div className="kpi-icon icon-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "#16a34a" }}>
              {stats.presentCount || 0}
            </div>
            <div className="kpi-sub">Classes attended</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">ABSENT</span>
              <div className="kpi-icon icon-red">
                <XCircle size={20} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "#dc2626" }}>
              {stats.absentCount || 0}
            </div>
            <div className="kpi-sub">Classes missed</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">ATTENDANCE RATE</span>
              <div className="kpi-icon icon-purple">
                <Clock size={20} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "#4f46e5" }}>
              {stats.percentage || 100}%
            </div>
            <div className="kpi-sub">Overall presence ratio</div>
          </div>
        </div>

        {/* Attendance Log Table */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <CalendarCheck size={18} color="#4f46e5" />
              <span>Detailed Attendance Log</span>
            </div>
          </div>

          {loading ? (
            <div className="empty-box">Loading attendance records...</div>
          ) : records.length === 0 ? (
            <div className="empty-box">No attendance sessions recorded yet.</div>
          ) : (
            <div className="table-responsive">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Date</th>
                    <th>Batch</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r, idx) => {
                    const st = (r.status || "").toLowerCase();
                    return (
                      <tr key={r.id || idx}>
                        <td style={{ color: "#64748b" }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>
                          {r.class_date ? new Date(r.class_date).toLocaleDateString("en-IN") : "—"}
                        </td>
                        <td>{r.batch_name || "Regular Batch"}</td>
                        <td>
                          <span className={`badge ${st === "present" ? "badge-success" : st === "late" ? "badge-warning" : "badge-danger"}`}>
                            ● {r.status || "Present"}
                          </span>
                        </td>
                        <td style={{ color: "#64748b" }}>{r.remarks || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default AttendancePage;
