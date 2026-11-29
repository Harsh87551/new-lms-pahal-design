import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { Link, useSearchParams } from "react-router-dom";
import {
  Users,
  Clock,
  Calendar,
  CheckCircle2,
  MapPin,
  Search,
  Sparkles,
  ArrowRight,
  BookOpen,
  Video,
  X,
  CreditCard,
  Building,
  ChevronLeft,
  Award,
  FileText,
  ExternalLink,
  Play,
  Layers,
  Eye,
  Download,
} from "lucide-react";
import "./BatchesPage.css";

const BatchesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState({
    batches: [],
    allBatches: [],
    stats: {
      totalBatches: 0,
      myBatchesCount: 0,
      activeSchedules: 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("enrolled"); // "all", "enrolled", "explore"
  const [searchTerm, setSearchTerm] = useState("");

  // Specific Batch Explorer View State
  const [activeBatchView, setActiveBatchView] = useState(null);
  const [batchServices, setBatchServices] = useState(null);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [activeServiceTab, setActiveServiceTab] = useState("materials"); // "materials" | "tests" | "classes" | "overview"

  // Load specific batch services
  const handleExploreBatch = async (batch) => {
    setActiveBatchView(batch);
    setServicesLoading(true);
    setActiveServiceTab("materials");
    setSearchParams({ batchId: batch.id });
    try {
      const res = await API.get(`/batches/${batch.id}/services`);
      if (res.data.success) {
        setBatchServices(res.data);
      }
    } catch (err) {
      console.error("Failed to load batch services:", err);
    } finally {
      setServicesLoading(false);
    }
  };

  useEffect(() => {
    const fetchBatches = async () => {
      try {
        const res = await API.get("/batches");
        if (res.data.success) {
          setData(res.data);
          const allB = res.data.allBatches || [];
          const paramId = searchParams.get("batchId") || searchParams.get("explore");
          if (paramId) {
            const matched = allB.find((b) => String(b.id) === String(paramId));
            if (matched) {
              handleExploreBatch(matched);
            }
          }
        }
      } catch (err) {
        console.error("Batches fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, []);

  const allBatches = data.allBatches || [];
  const enrolledBatches = allBatches.filter((b) => b.isEnrolled);
  const exploreBatches = allBatches.filter((b) => !b.isEnrolled);
  const stats = data.stats || {};

  // Tab Filtering
  let displayList =
    activeTab === "enrolled"
      ? enrolledBatches
      : activeTab === "explore"
        ? exploreBatches
        : allBatches;

  // Search Filtering
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    displayList = displayList.filter(
      (b) =>
        (b.batch_name || "").toLowerCase().includes(term) ||
        (b.course_name || "").toLowerCase().includes(term) ||
        (b.center_name || "").toLowerCase().includes(term)
    );
  }

  return (
    <>
      <Header
        title={
          activeBatchView ? (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span>{activeBatchView.batch_name}</span>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 800,
                  padding: "2px 10px",
                  borderRadius: "20px",
                  background: activeBatchView.isEnrolled ? "rgba(16, 185, 129, 0.15)" : "rgba(124, 58, 237, 0.15)",
                  color: activeBatchView.isEnrolled ? "#059669" : "#7c3aed",
                  border: `1px solid ${activeBatchView.isEnrolled ? "rgba(16, 185, 129, 0.3)" : "rgba(124, 58, 237, 0.3)"}`,
                }}
              >
                {activeBatchView.isEnrolled ? "● Enrolled Batch" : "○ Available Batch"}
              </span>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span>Batches & Class Schedules</span>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: "20px",
                  background: "rgba(124, 58, 237, 0.15)",
                  color: "#7c3aed",
                  border: "1px solid rgba(124, 58, 237, 0.3)",
                }}
              >
                {allBatches.length} Batches Active
              </span>
            </div>
          )
        }
        subtitle={
          activeBatchView
            ? "Batch Hub • Study Materials, Test Series, Live Classes & Schedule"
            : "Your assigned classes, classroom centers, and weekly timings"
        }
      />

      <div className="page-body">
        {/* ======================================================== */}
        {/* 1. SPECIFIC BATCH EXPLORER VIEW (WHEN EXPLORE IS CLICKED) */}
        {/* ======================================================== */}
        {activeBatchView ? (
          <div className="batch-explorer-container">
            {/* Top Back Navigation & Batch Meta Strip */}
            <div className="batch-explorer-header">
              <button
                type="button"
                className="batch-back-btn"
                onClick={() => {
                  setActiveBatchView(null);
                  setBatchServices(null);
                  setSearchParams({});
                }}
              >
                <ChevronLeft size={16} />
                <span>Back to All Batches</span>
              </button>

              <div className="batch-explorer-meta-strip">
                <span className="batch-meta-tag">
                  <BookOpen size={13} style={{ color: "#2563eb" }} />
                  <span>{activeBatchView.course_name}</span>
                </span>
                <span className="batch-meta-tag">
                  <MapPin size={13} style={{ color: "#059669" }} />
                  <span>{activeBatchView.center_name || "Campus / Online"}</span>
                </span>
                <span className="batch-meta-tag">
                  <Clock size={13} style={{ color: "#7c3aed" }} />
                  <span>{activeBatchView.batch_time}</span>
                </span>
                <span className="batch-meta-tag">
                  <Calendar size={13} style={{ color: "#ea580c" }} />
                  <span>AY {activeBatchView.academic_year}</span>
                </span>
              </div>
            </div>

            {/* Horizontal Tabs: Study Material, Test Series, Live Classes, Schedule */}
            <div className="batch-service-tabs-bar">
              <button
                type="button"
                className={`batch-service-tab-btn ${activeServiceTab === "materials" ? "active" : ""}`}
                onClick={() => setActiveServiceTab("materials")}
              >
                <BookOpen size={16} />
                <span>Study Material</span>
                <span className="batch-tab-count">{batchServices?.materials?.length ?? 0}</span>
              </button>

              <button
                type="button"
                className={`batch-service-tab-btn ${activeServiceTab === "tests" ? "active" : ""}`}
                onClick={() => setActiveServiceTab("tests")}
              >
                <Award size={16} />
                <span>Test Series</span>
                <span className="batch-tab-count">{batchServices?.tests?.length ?? 0}</span>
              </button>

              <button
                type="button"
                className={`batch-service-tab-btn ${activeServiceTab === "classes" ? "active" : ""}`}
                onClick={() => setActiveServiceTab("classes")}
              >
                <Video size={16} />
                <span>Live Classes</span>
                <span className="batch-tab-count">{batchServices?.liveClasses?.length ?? 0}</span>
              </button>

              <button
                type="button"
                className={`batch-service-tab-btn ${activeServiceTab === "overview" ? "active" : ""}`}
                onClick={() => setActiveServiceTab("overview")}
              >
                <Building size={16} />
                <span>Batch Schedule & Info</span>
              </button>
            </div>

            {/* Tab Body Content */}
            {servicesLoading ? (
              <div className="empty-box" style={{ padding: "50px 20px" }}>
                <div style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-muted)" }}>
                  Loading {activeBatchView.batch_name} services...
                </div>
              </div>
            ) : (
              <div className="batch-service-tab-body">
                {/* ------------------------------------------------ */}
                {/* TAB 1: STUDY MATERIAL (TABLE VIEW)               */}
                {/* ------------------------------------------------ */}
                {activeServiceTab === "materials" && (
                  <div>
                    {!batchServices?.materials || batchServices.materials.length === 0 ? (
                      <div className="empty-box" style={{ padding: "45px 20px" }}>
                        <BookOpen size={42} className="empty-icon" />
                        <div className="empty-title">No Study Materials for this Batch Yet</div>
                        <div className="empty-desc">
                          Study materials, handouts, and PDF notes assigned specifically to{" "}
                          <b>{activeBatchView.batch_name}</b> will appear here.
                        </div>
                      </div>
                    ) : (
                      <div className="batch-table-responsive">
                        <table className="batch-services-table">
                          <thead>
                            <tr>
                              <th style={{ width: "45px" }}>#</th>
                              <th>Document / Topic Title</th>
                              <th>Category</th>
                              <th>Format</th>
                              <th>Date Added</th>
                              <th style={{ textAlign: "right" }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {batchServices.materials.map((mat, idx) => (
                              <tr key={mat.id}>
                                <td className="cell-num">{idx + 1}</td>
                                <td>
                                  <div className="table-title-cell">
                                    <FileText size={16} className="table-title-icon" />
                                    <div>
                                      <div className="table-title-main">{mat.title}</div>
                                      {mat.description && (
                                        <div className="table-title-sub" title={mat.description}>
                                          {mat.description}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span className="batch-service-cat-badge">
                                    {mat.category || "Notes"}
                                  </span>
                                </td>
                                <td>
                                  <span className="batch-service-type-badge">
                                    {String(mat.file_type || "pdf").toUpperCase()}
                                  </span>
                                </td>
                                <td className="cell-muted">
                                  {mat.created_at
                                    ? new Date(mat.created_at).toLocaleDateString("en-IN")
                                    : "Available"}
                                </td>
                                <td style={{ textAlign: "right" }}>
                                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", justifyContent: "flex-end" }}>
                                    <a
                                      href={mat.file_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="batch-table-btn"
                                      title="Open file in new tab"
                                    >
                                      <Eye size={13} />
                                      <span>View</span>
                                    </a>
                                    <a
                                      href={mat.file_url}
                                      download
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="batch-table-btn btn-blue"
                                      title="Download file"
                                    >
                                      <Download size={13} />
                                      <span>Download</span>
                                    </a>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ------------------------------------------------ */}
                {/* TAB 2: TEST SERIES (TABLE VIEW)                  */}
                {/* ------------------------------------------------ */}
                {activeServiceTab === "tests" && (
                  <div>
                    {!batchServices?.tests || batchServices.tests.length === 0 ? (
                      <div className="empty-box" style={{ padding: "45px 20px" }}>
                        <Award size={42} className="empty-icon" />
                        <div className="empty-title">No Test Series for this Batch Yet</div>
                        <div className="empty-desc">
                          Online mock tests and assessments scheduled for{" "}
                          <b>{activeBatchView.batch_name}</b> will appear here.
                        </div>
                      </div>
                    ) : (
                      <div className="batch-table-responsive">
                        <table className="batch-services-table">
                          <thead>
                            <tr>
                              <th style={{ width: "45px" }}>#</th>
                              <th>Test Examination Name</th>
                              <th>Course Tag</th>
                              <th>Questions</th>
                              <th>Duration</th>
                              <th>Max Marks</th>
                              <th style={{ textAlign: "right" }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {batchServices.tests.map((test, idx) => (
                              <tr key={test.id}>
                                <td className="cell-num">{idx + 1}</td>
                                <td>
                                  <div className="table-title-cell">
                                    <Award size={16} className="table-title-icon icon-purple" />
                                    <div className="table-title-main">{test.test_name}</div>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className="batch-service-cat-badge"
                                    style={{ background: "rgba(124, 58, 237, 0.12)", color: "#7c3aed" }}
                                  >
                                    {test.course_name || "Course Exam"}
                                  </span>
                                </td>
                                <td>
                                  <span className="batch-metric-pill">
                                    <Layers size={12} /> {test.total_questions || 10} Qs
                                  </span>
                                </td>
                                <td>
                                  <span className="batch-metric-pill">
                                    <Clock size={12} /> {test.duration_minutes || 60} Mins
                                  </span>
                                </td>
                                <td>
                                  <span className="batch-metric-pill" style={{ color: "#059669" }}>
                                    +{test.total_marks || 100}
                                  </span>
                                </td>
                                <td style={{ textAlign: "right" }}>
                                  <Link to="/tests" className="batch-table-btn btn-blue">
                                    <Play size={13} fill="#ffffff" />
                                    <span>Attempt Test</span>
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ------------------------------------------------ */}
                {/* TAB 3: LIVE CLASSES (TABLE VIEW)                 */}
                {/* ------------------------------------------------ */}
                {activeServiceTab === "classes" && (
                  <div>
                    {!batchServices?.liveClasses || batchServices.liveClasses.length === 0 ? (
                      <div className="empty-box" style={{ padding: "45px 20px" }}>
                        <Video size={42} className="empty-icon" />
                        <div className="empty-title">No Live Classes Scheduled for this Batch</div>
                        <div className="empty-desc">
                          Live whiteboard classes and interactive video lectures for{" "}
                          <b>{activeBatchView.batch_name}</b> will appear here.
                        </div>
                      </div>
                    ) : (
                      <div className="batch-table-responsive">
                        <table className="batch-services-table">
                          <thead>
                            <tr>
                              <th style={{ width: "45px" }}>#</th>
                              <th>Class Topic / Session</th>
                              <th>Faculty Mentor</th>
                              <th>Platform</th>
                              <th>Schedule Date & Time</th>
                              <th>Duration</th>
                              <th style={{ textAlign: "right" }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {batchServices.liveClasses.map((cls, idx) => (
                              <tr key={cls.id}>
                                <td className="cell-num">{idx + 1}</td>
                                <td>
                                  <div className="table-title-cell">
                                    <Video size={16} className="table-title-icon icon-blue" />
                                    <div className="table-title-main">{cls.title}</div>
                                  </div>
                                </td>
                                <td className="cell-bold">{cls.faculty}</td>
                                <td>
                                  <span
                                    className="batch-service-cat-badge"
                                    style={{ background: "rgba(37, 99, 235, 0.12)", color: "#2563eb" }}
                                  >
                                    {cls.platform}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px" }}>
                                    <Clock size={12} style={{ color: "var(--text-muted)" }} />
                                    <span>
                                      {cls.date} • {cls.time}
                                    </span>
                                  </div>
                                </td>
                                <td className="cell-muted">{cls.duration}</td>
                                <td style={{ textAlign: "right" }}>
                                  <a
                                    href={cls.link && cls.link !== "#" ? cls.link : "/classes"}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="batch-table-btn btn-green"
                                  >
                                    <Video size={13} />
                                    <span>Join Class</span>
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ------------------------------------------------ */}
                {/* TAB 4: BATCH SCHEDULE & OVERVIEW                 */}
                {/* ------------------------------------------------ */}
                {activeServiceTab === "overview" && (
                  <div className="batch-overview-wrap">
                    <div className="batch-overview-details-card">
                      <h4 style={{ fontSize: "15px", fontWeight: 800, marginBottom: "14px", color: "var(--text-main)" }}>
                        Batch Schedule & Enrollment Information
                      </h4>

                      <div className="batch-overview-info-grid">
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Batch Name</span>
                          <span className="batch-tile-val">{activeBatchView.batch_name}</span>
                        </div>
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Program / Course</span>
                          <span className="batch-tile-val">{activeBatchView.course_name}</span>
                        </div>
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Classroom / Center</span>
                          <span className="batch-tile-val">{activeBatchView.center_name || "Campus / Online"}</span>
                        </div>
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Class Schedule Timings</span>
                          <span className="batch-tile-val" style={{ color: "#2563eb", fontWeight: 800 }}>
                            {activeBatchView.batch_time}
                          </span>
                        </div>
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Academic Session</span>
                          <span className="batch-tile-val">AY {activeBatchView.academic_year}</span>
                        </div>
                        <div className="batch-info-tile">
                          <span className="batch-tile-label">Batch Fee</span>
                          <span className="batch-tile-val" style={{ color: (activeBatchView.isFree || Number(activeBatchView.fee) === 0) ? "#10b981" : "var(--text-main)", fontWeight: 800 }}>
                            {(activeBatchView.isFree || Number(activeBatchView.fee) === 0)
                              ? "FREE (Enrolled)"
                              : `₹${(activeBatchView.fee || 0).toLocaleString("en-IN")}`}
                          </span>
                        </div>
                      </div>

                      {activeBatchView.admission_no && (
                        <div className="batch-enrollment-box">
                          <div style={{ fontWeight: 800, marginBottom: "8px", color: "#1e293b", fontSize: "13px" }}>
                            Student Enrollment Credentials:
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", marginBottom: "4px" }}>
                            <span style={{ color: "#64748b" }}>Admission Number:</span>
                            <strong style={{ color: "#2563eb" }}>{activeBatchView.admission_no}</strong>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                            <span style={{ color: "#64748b" }}>Enrolled Date:</span>
                            <span>
                              {activeBatchView.admission_date
                                ? new Date(activeBatchView.admission_date).toLocaleDateString("en-IN")
                                : "Active"}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ======================================================== */
          /* 2. TOTAL BATCHES VIEW (NORMAL GRID VIEW)                 */
          /* ======================================================== */
          <>
            {/* Top 4 KPI Metrics Strip */}
            <div className="batch-kpi-grid">
              {/* 1. Total Batches */}
              <div className="batch-kpi-card">
                <div className="batch-kpi-icon icon-purple">
                  <Users size={20} />
                </div>
                <div className="batch-kpi-content">
                  <span className="batch-kpi-lbl">TOTAL BATCHES</span>
                  <span className="batch-kpi-val">{stats.totalBatches || allBatches.length}</span>
                </div>
              </div>

              {/* 2. My Enrolled Batches */}
              <div className="batch-kpi-card">
                <div className="batch-kpi-icon icon-green">
                  <CheckCircle2 size={20} />
                </div>
                <div className="batch-kpi-content">
                  <span className="batch-kpi-lbl">ASSIGNED BATCHES</span>
                  <span className="batch-kpi-val">
                    {enrolledBatches.length === 1
                      ? "1 Assigned Batch"
                      : `${enrolledBatches.length} Assigned Batches`}
                  </span>
                </div>
              </div>

              {/* 3. Study Centers */}
              <div className="batch-kpi-card">
                <div className="batch-kpi-icon icon-blue">
                  <Building size={20} />
                </div>
                <div className="batch-kpi-content">
                  <span className="batch-kpi-lbl">STUDY CENTERS</span>
                  <span className="batch-kpi-val">
                    {new Set(allBatches.map((b) => b.center_name)).size} Campus Locations
                  </span>
                </div>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="batch-filter-bar">
              <div className="batch-pills-left">
                <button
                  type="button"
                  className={`batch-pill-btn ${activeTab === "enrolled" ? "active" : ""}`}
                  onClick={() => setActiveTab("enrolled")}
                >
                  My Batches ({enrolledBatches.length})
                </button>
                <button
                  type="button"
                  className={`batch-pill-btn ${activeTab === "explore" ? "active" : ""}`}
                  onClick={() => setActiveTab("explore")}
                >
                  Explore Batches ({exploreBatches.length})
                </button>
              </div>

              <div className="batch-controls-right">
                <div className="batch-search-field">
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
                    placeholder="Search by batch, course, or center..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Batches 3-Column Grid */}
            {loading ? (
              <div className="empty-box">Loading your batches...</div>
            ) : displayList.length === 0 ? (
              <div className="empty-box">
                No batches found matching your search filter.
              </div>
            ) : (
              <div className="batch-cards-grid">
                {displayList.map((batch) => (
                  <div key={batch.id} className="batch-card-item">
                    {/* Top Gradient Banner */}
                    <div
                      className="batch-banner-gradient"
                      style={{ background: batch.gradient }}
                    >
                      <div className="batch-banner-decor-1" />
                      <div className="batch-banner-decor-2" />

                      <div className="batch-banner-top-row">
                        <span className="batch-number-badge">
                          <Sparkles size={12} />
                          <span>Batch #{batch.batchNumber}</span>
                        </span>

                        <button
                          type="button"
                          className={`batch-banner-action-pill ${
                            batch.isEnrolled ? "enrolled" : "open"
                          }`}
                          onClick={() => handleExploreBatch(batch)}
                        >
                          {batch.isEnrolled ? (
                            <>
                              <CheckCircle2 size={13} />
                              <span>Enrolled</span>
                            </>
                          ) : (
                            <span>Available</span>
                          )}
                        </button>
                      </div>

                      <div className="batch-banner-bottom-row">
                        <div className="batch-banner-icon-bubble">
                          <MapPin size={13} color="#ffffff" />
                        </div>
                        <span>{batch.center_name || "Online Campus"}</span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="batch-card-content">
                      <h3 className="batch-card-heading">{batch.batch_name}</h3>
                      <div className="batch-card-course">{batch.course_name}</div>

                      <div className="batch-info-stack">
                        <div className="batch-info-line">
                          <CreditCard size={14} style={{ color: "#059669" }} />
                          <span>
                            Batch Fee:{" "}
                            <strong
                              style={{
                                color:
                                  batch.isFree || Number(batch.fee) === 0
                                    ? "#10b981"
                                    : "var(--text-main)",
                              }}
                            >
                              {batch.isFree || Number(batch.fee) === 0 ? (
                                <span style={{ color: "#10b981", fontWeight: 800 }}>
                                  FREE
                                </span>
                              ) : (
                                `₹${(batch.fee || 0).toLocaleString("en-IN")}`
                              )}
                            </strong>
                            {batch.cross_price && !batch.isFree && (
                              <span
                                style={{
                                  textDecoration: "line-through",
                                  color: "var(--text-muted)",
                                  fontSize: "11px",
                                  marginLeft: "6px",
                                }}
                              >
                                ₹{batch.cross_price.toLocaleString("en-IN")}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="batch-info-line">
                          <Clock size={14} style={{ color: "#0284c7" }} />
                          <span>
                            Timings: <strong>{batch.batch_time}</strong>
                          </span>
                        </div>
                        <div className="batch-info-line">
                          <Calendar size={14} style={{ color: "#10b981" }} />
                          <span>
                            Session: <strong>AY {batch.academic_year}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="batch-card-footer">
                        <span className="batch-footer-type">{batch.batch_type}</span>
                        <button
                          type="button"
                          className="batch-view-btn"
                          onClick={() => handleExploreBatch(batch)}
                          title={`Explore ${batch.batch_name} study material, tests & classes`}
                        >
                          <span>Explore</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};

export default BatchesPage;
