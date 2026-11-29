import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  CheckCircle2,
  Layers,
  Users,
  Search,
  SlidersHorizontal,
  Sparkles,
  Code,
  Laptop,
  FileText,
  User,
  ArrowRight,
  X,
  BookOpen,
  Video,
  CreditCard,
  Calendar,
} from "lucide-react";
import "./CoursesPage.css";

const CoursesPage = () => {
  const [data, setData] = useState({
    allPrograms: [],
    courses: [],
    stats: {
      totalPrograms: 6,
      activeEnrollment: "Enrolled Course",
      activeBatches: 6,
    },
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("enrolled"); // "all", "enrolled", "explore"
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("default"); // "default", "fee-low", "fee-high", "title"
  const [selectedCourse, setSelectedCourse] = useState(null);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await API.get("/courses");
        if (res.data.success) {
          setData(res.data);
        }
      } catch (err) {
        console.error("Courses load error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  const allPrograms = data.allPrograms || [];
  const enrolledList = allPrograms.filter((p) => p.isEnrolled);
  const exploreList = allPrograms.filter((p) => !p.isEnrolled);
  const stats = data.stats || {};

  // Tab Filtering
  let displayList =
    activeTab === "enrolled"
      ? enrolledList
      : activeTab === "explore"
        ? exploreList
        : allPrograms;

  // Search Filtering
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    displayList = displayList.filter(
      (p) =>
        (p.title || "").toLowerCase().includes(term) ||
        (p.description || "").toLowerCase().includes(term)
    );
  }

  // Sorting
  if (sortOrder === "fee-low") {
    displayList = [...displayList].sort((a, b) => (a.fee || 0) - (b.fee || 0));
  } else if (sortOrder === "fee-high") {
    displayList = [...displayList].sort((a, b) => (b.fee || 0) - (a.fee || 0));
  } else if (sortOrder === "title") {
    displayList = [...displayList].sort((a, b) =>
      (a.title || "").localeCompare(b.title || "")
    );
  }

  return (
    <>
      {/* Top Header matching screenshot */}
      <Header
        title={
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span>Courses & Programs</span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                padding: "2px 8px",
                borderRadius: "20px",
                background: "rgba(37, 99, 235, 0.15)",
                color: "#2563eb",
                border: "1px solid rgba(37, 99, 235, 0.3)",
              }}
            >
              {allPrograms.length} Active
            </span>
          </div>
        }
        subtitle="Explore active syllabus, program curriculum,and batch schedules for your courses."
      />

      <div className="page-body">
        {/* Top 4 KPI Metrics Strip */}
        <div className="course-kpi-grid">
          {/* 1. Total Programs */}
          <div className="course-kpi-card">
            <div className="course-kpi-icon icon-blue">
              <GraduationCap size={20} />
            </div>
            <div className="course-kpi-content">
              <span className="course-kpi-lbl">TOTAL PROGRAMS</span>
              <span className="course-kpi-val">{stats.totalPrograms || allPrograms.length}</span>
            </div>
          </div>

          {/* 2. Active Enrollment */}
          <div className="course-kpi-card">
            <div className="course-kpi-icon icon-green">
              <CheckCircle2 size={20} />
            </div>
            <div className="course-kpi-content">
              <span className="course-kpi-lbl">ACTIVE ENROLLMENT</span>
              <span
                className="course-kpi-val"
                title={stats.activeEnrollment}
                style={{ fontSize: "14px" }}
              >
                {stats.activeEnrollment || "None Active"}
              </span>
            </div>
          </div>

          {/* 3. Active Batches */}
          <div className="course-kpi-card">
            <div className="course-kpi-icon icon-indigo">
              <Layers size={20} />
            </div>
            <div className="course-kpi-content">
              <span className="course-kpi-lbl">ACTIVE BATCHES</span>
              <span className="course-kpi-val">{stats.activeBatches || 6}</span>
            </div>
          </div>


        </div>

        {/* Filter and Search Controls Bar */}
        <div className="course-filter-bar">
          {/* Left Pill Tabs */}
          <div className="course-pills-left">
            {/* <button
              type="button"
              className={`course-pill-btn ${activeTab === "all" ? "active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              All Courses ({allPrograms.length})
            </button> */}
            <button
              type="button"
              className={`course-pill-btn ${activeTab === "enrolled" ? "active" : ""}`}
              onClick={() => setActiveTab("enrolled")}
            >
              My Enrolled ({enrolledList.length})
            </button>
            <button
              type="button"
              className={`course-pill-btn ${activeTab === "explore" ? "active" : ""}`}
              onClick={() => setActiveTab("explore")}
            >
              Explore ({exploreList.length})
            </button>
          </div>

          {/* Right Search & Sort Dropdown */}
          <div className="course-controls-right">
            <div className="course-search-field">
              <Search
                size={15}
                style={{
                  position: "absolute",
                  left: "11px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              />
              <input
                type="text"
                placeholder="Search course title or keyword..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="course-sort-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="default">Default Order</option>
              <option value="title">Course Name (A-Z)</option>
              <option value="fee-low">Fee: Low to High</option>
              <option value="fee-high">Fee: High to Low</option>
            </select>
          </div>
        </div>

        {/* 3-Column Courses Grid */}
        {loading ? (
          <div className="empty-box">Loading courses & programs...</div>
        ) : displayList.length === 0 ? (
          <div className="empty-box">
            No courses found matching your filter or search query.
          </div>
        ) : (
          <div className="course-cards-grid">
            {displayList.map((course) => (
              <div key={course.id} className="course-card-item">
                {/* Top Gradient Banner */}
                <div
                  className="course-banner-gradient"
                  style={{ background: course.gradient }}
                >
                  {/* Decorative Overlapping Circles */}
                  <div className="course-banner-decor-1" />
                  <div className="course-banner-decor-2" />

                  {/* Top Row: Course Number & Status Pill */}
                  <div className="course-banner-top-row">
                    <span className="course-number-badge">
                      <Sparkles size={12} />
                      <span>Course #{course.courseNumber}</span>
                    </span>

                    <button
                      type="button"
                      className={`course-banner-action-pill ${course.isEnrolled ? "enrolled" : "open"
                        }`}
                      onClick={() => setSelectedCourse(course)}
                    >
                      {course.isEnrolled ? (
                        <>
                          <CheckCircle2 size={13} />
                          <span>Enrolled</span>
                        </>
                      ) : (
                        <span>Open Program</span>
                      )}
                    </button>
                  </div>

                  {/* Bottom Row inside Banner: Batch Pill */}
                  <div className="course-banner-bottom-row">
                    <div className="course-banner-icon-bubble">
                      <Code size={13} color="#ffffff" />
                    </div>
                    <span>{course.activeBatchesCount || 1} Active Batch</span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="course-card-content">
                  <h3 className="course-card-heading">{course.title}</h3>
                  <p className="course-card-description">{course.description}</p>

                  {/* Metadata Row: Mode, Notes */}
                  <div className="course-meta-pills-row">
                    {(course.isFree || Number(course.fee) === 0) && (
                      <span className="course-meta-badge course-badge-free">
                        <Sparkles size={11} color="#10b981" />
                        <span>FREE</span>
                      </span>
                    )}

                    <span className="course-meta-badge">
                      <Laptop size={12} style={{ color: "#10b981" }} />
                      <span>{course.mode}</span>
                    </span>

                    <span className="course-meta-badge">
                      <FileText size={12} style={{ color: "#8b5cf6" }} />
                      <span>{course.notesCount || 1} Notes</span>
                    </span>
                  </div>

                  {/* Bottom Fee and View Course Button */}
                  <div className="course-card-footer">
                    <div className="course-fee-info">
                      <span className="course-fee-tag">PROGRAM FEE</span>
                      <span className="course-fee-number">
                        {course.isFree || Number(course.fee) === 0 ? (
                          <span className="course-fee-free">FREE</span>
                        ) : (
                          `₹${(course.fee || 0).toLocaleString("en-IN")}`
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="course-view-btn"
                      onClick={() => setSelectedCourse(course)}
                    >
                      <span>View Course</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Modal for View Course Details */}
      {selectedCourse && (
        <div
          className="course-modal-backdrop"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            className="course-modal-window"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="course-modal-header">
              <div>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: "#2563eb",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Course #{selectedCourse.courseNumber} • {selectedCourse.mode}
                </span>
                <h3 className="course-modal-title">{selectedCourse.title}</h3>
              </div>
              <button
                type="button"
                className="course-modal-close"
                onClick={() => setSelectedCourse(null)}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="course-modal-body">
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--text-muted)",
                  lineHeight: 1.5,
                  marginBottom: "18px",
                }}
              >
                {selectedCourse.description}
              </p>


              {/* If student is enrolled, show their admission breakdown */}
              {selectedCourse.enrollmentDetails && (
                <div
                  style={{
                    border: "1px dashed var(--border-color)",
                    borderRadius: "10px",
                    padding: "14px",
                    marginBottom: "18px",
                    fontSize: "12.5px",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 800,
                      marginBottom: "8px",
                      color: "var(--text-main)",
                    }}
                  >
                    Your Admission Details:
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Reg / Admission No:</span>
                    <strong style={{ color: "var(--primary)" }}>
                      {selectedCourse.enrollmentDetails.admission_no}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Assigned Batch:</span>
                    <span>{selectedCourse.enrollmentDetails.batch_name}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Course Fee:</span>
                    <strong>
                      {(selectedCourse.isFree || Number(selectedCourse.enrollmentDetails.computed?.baseFee || selectedCourse.fee || 0) === 0) ? (
                        <span style={{ color: "#10b981", fontWeight: 800 }}>FREE (No Fee Required)</span>
                      ) : (
                        `₹${(selectedCourse.enrollmentDetails.computed?.baseFee || selectedCourse.fee || 0).toLocaleString("en-IN")}`
                      )}
                    </strong>
                  </div>
                  {selectedCourse.enrollmentDetails.computed?.discount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span style={{ color: "var(--text-muted)" }}>Discount:</span>
                      <strong style={{ color: "#16a34a" }}>-₹{selectedCourse.enrollmentDetails.computed.discount.toLocaleString("en-IN")}</strong>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Net Payable:</span>
                    <strong>₹{(selectedCourse.enrollmentDetails.computed?.netPayable || selectedCourse.fee || 0).toLocaleString("en-IN")}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Paid Amount:</span>
                    <strong style={{ color: "#16a34a" }}>₹{(selectedCourse.enrollmentDetails.computed?.paidAmount || 0).toLocaleString("en-IN")}</strong>
                  </div>
                  {selectedCourse.enrollmentDetails.computed?.outstandingDue > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span style={{ color: "var(--text-muted)" }}>Outstanding Due:</span>
                      <strong style={{ color: "#dc2626" }}>₹{selectedCourse.enrollmentDetails.computed.outstandingDue.toLocaleString("en-IN")}</strong>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-muted)" }}>Payment Status:</span>
                    <span style={{ fontWeight: 700, color: selectedCourse.enrollmentDetails.computed?.outstandingDue === 0 ? "#16a34a" : "#ea580c" }}>
                      {selectedCourse.enrollmentDetails.computed?.status || "Recorded"}
                    </span>
                  </div>
                </div>
              )}

              {/* Direct Quick Shortcuts */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
                <Link
                  to="/materials"
                  className="btn btn-secondary"
                  style={{ fontSize: "12px", justifyContent: "center" }}
                  onClick={() => setSelectedCourse(null)}
                >
                  <BookOpen size={14} color="#0284c7" />
                  <span>Notes</span>
                </Link>
                <Link
                  to="/classes"
                  className="btn btn-secondary"
                  style={{ fontSize: "12px", justifyContent: "center" }}
                  onClick={() => setSelectedCourse(null)}
                >
                  <Video size={14} color="#4f46e5" />
                  <span>Classes</span>
                </Link>
                <Link
                  to="/fees"
                  className="btn btn-secondary"
                  style={{ fontSize: "12px", justifyContent: "center" }}
                  onClick={() => setSelectedCourse(null)}
                >
                  <CreditCard size={14} color="#059669" />
                  <span>Fees</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CoursesPage;
