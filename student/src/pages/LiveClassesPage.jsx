import React, { useEffect, useState, useMemo } from "react";
import Header from "../components/Header";
import API, { getBackendOrigin } from "../services/api";
import {
  Video,
  Clock,
  Calendar,
  User,
  ExternalLink,
  PlayCircle,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  AlertCircle,
  X,
  Layers,
  BookOpen,
} from "lucide-react";
import "./LiveClassesPage.css";

const LiveClassesPage = () => {
  const [data, setData] = useState({
    enrolled: { courses: [], batches: [] },
    stats: { total: 0, live: 0, upcoming: 0, previous: 0 },
    liveClasses: [],
    upcomingClasses: [],
    previousClasses: [],
    allClasses: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'live' | 'upcoming' | 'previous'
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("newest"); // 'newest' | 'oldest'

  // Video Player Modal state
  const [activeVideo, setActiveVideo] = useState(null);

  // Active online class attendance session (backend-tracked)
  const [activeSession, setActiveSession] = useState(null);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (!activeSession?.id) return undefined;
    const classId = activeSession.id;

    const sendHeartbeat = async () => {
      try {
        const res = await API.post(`/classes/${encodeURIComponent(classId)}/heartbeat`);
        if (res.data?.success) {
          if (res.data.ended) {
            setActiveSession(null);
            return;
          }
          setActiveSession((prev) =>
            prev && prev.id === classId
              ? {
                  ...prev,
                  attendedSeconds: res.data.attendedSeconds ?? prev.attendedSeconds,
                  totalDurationSeconds: res.data.totalDurationSeconds ?? prev.totalDurationSeconds,
                  percentage: res.data.percentage ?? prev.percentage,
                }
              : prev
          );
        }
      } catch (_) {}
    };

    const interval = setInterval(sendHeartbeat, 20000);

    const handleUnloadLeave = () => {
      try {
        fetch(`${getBackendOrigin()}/api/student/classes/${encodeURIComponent(classId)}/leave`, {
          method: "POST",
          credentials: "include",
          keepalive: true,
        });
      } catch (_) {}
    };

    window.addEventListener("pagehide", handleUnloadLeave);
    window.addEventListener("beforeunload", handleUnloadLeave);
    return () => {
      clearInterval(interval);
      window.removeEventListener("pagehide", handleUnloadLeave);
      window.removeEventListener("beforeunload", handleUnloadLeave);
    };
  }, [activeSession?.id]);

  const handleJoinClass = async (cls) => {
    try {
      const res = await API.post(`/classes/${encodeURIComponent(cls.id)}/join`);
      if (res.data?.success) {
        setActiveSession({
          id: cls.id,
          title: cls.title,
          attendedSeconds: 0,
          totalDurationSeconds: res.data.totalDurationSeconds || 3600,
          percentage: 0,
        });
      }
    } catch (err) {
      console.warn("Could not start attendance tracking:", err?.message);
    }
    if (cls.student_link) {
      window.open(cls.student_link, "_blank", "noopener,noreferrer");
    }
  };

  const handleLeaveClass = async () => {
    if (!activeSession?.id) return;
    const classId = activeSession.id;
    try {
      await API.post(`/classes/${encodeURIComponent(classId)}/leave`);
    } catch (_) {}
    setActiveSession(null);
  };

  const fetchClasses = async () => {
    try {
      setLoading(true);
      const res = await API.get("/classes");
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Classes load error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Convert various YouTube formats to standard embed format
  const getEmbedUrl = (rawUrl) => {
    if (!rawUrl) return null;
    try {
      if (rawUrl.includes("youtube.com/watch?v=")) {
        const videoId = rawUrl.split("watch?v=")[1].split("&")[0];
        return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
      }
      if (rawUrl.includes("youtu.be/")) {
        const videoId = rawUrl.split("youtu.be/")[1].split("?")[0];
        return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
      }
      if (rawUrl.includes("youtube.com/live/")) {
        const videoId = rawUrl.split("youtube.com/live/")[1].split("?")[0];
        return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
      }
      return rawUrl;
    } catch {
      return rawUrl;
    }
  };

  // Filtered and sorted class list
  const filteredClasses = useMemo(() => {
    let list = [];
    if (activeTab === "live") list = data.liveClasses || [];
    else if (activeTab === "upcoming") list = data.upcomingClasses || [];
    else if (activeTab === "previous") list = data.previousClasses || [];
    else list = data.allClasses || [];

    // Filter by search query
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (c) =>
          (c.title && c.title.toLowerCase().includes(q)) ||
          (c.course && c.course.toLowerCase().includes(q)) ||
          (c.batch_name && c.batch_name.toLowerCase().includes(q))
      );
    }

    // Filter by specific batch if selected
    if (selectedBatch !== "ALL") {
      list = list.filter((c) =>
        (c.batch_name || "").toLowerCase().includes(selectedBatch.toLowerCase())
      );
    }

    // Sort order
    return [...list].sort((a, b) => {
      const dateA = new Date(a.date_raw || 0).getTime();
      const dateB = new Date(b.date_raw || 0).getTime();
      return sortOrder === "newest" ? dateB - dateA : dateA - dateB;
    });
  }, [data, activeTab, searchTerm, selectedBatch, sortOrder]);

  return (
    <>
      <Header
        title="Live Classes"
        subtitle="Join live interactive classrooms and access recorded lecture archives"
      />

      <div className="page-body">
        {activeSession && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              padding: "12px 16px",
              marginBottom: "14px",
              borderRadius: "10px",
              background: "#ecfdf5",
              border: "1px solid #86efac",
              color: "#065f46",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", fontWeight: 600 }}>
              <CheckCircle2 size={18} style={{ color: "#16a34a", flexShrink: 0 }} />
              <span>
                Attendance Tracking Active: <strong>{activeSession.title}</strong> — Connected{" "}
                {Math.floor((activeSession.attendedSeconds || 0) / 60)}m{" "}
                {Math.floor((activeSession.attendedSeconds || 0) % 60)}s (
                {Number(activeSession.percentage || 0).toFixed(1)}% of class)
              </span>
            </div>
            <button
              type="button"
              onClick={handleLeaveClass}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid #fca5a5",
                background: "#fef2f2",
                color: "#b91c1c",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Leave Class
            </button>
          </div>
        )}

        {/* Top Enrolled Scope Banner */}
        <div className="classes-scope-banner">
          <div className="classes-scope-left">
            <div className="classes-scope-icon">
              <GraduationCap size={22} />
            </div>
            <div>
              <h3 className="classes-scope-title">Your Enrolled Classrooms</h3>
              <p className="classes-scope-desc">
                Displaying live, scheduled, and past lectures strictly for your registered curriculum
              </p>
            </div>
          </div>

          <div className="classes-scope-pills">
            {data.enrolled.courses && data.enrolled.courses.length > 0 && (
              <span className="scope-pill scope-pill-course">
                <BookOpen size={13} />
                <span>Course: {data.enrolled.courses.join(", ")}</span>
              </span>
            )}

            {data.enrolled.batches && data.enrolled.batches.length > 0 && (
              <span className="scope-pill scope-pill-batch">
                <Layers size={13} />
                <span>Batch: {data.enrolled.batches.join(", ")}</span>
              </span>
            )}
          </div>
        </div>

        {/* 4 KPI Metrics Cards */}
        <div className="classes-kpi-grid">
          <div
            className="classes-kpi-card"
            style={{ cursor: "pointer" }}
            onClick={() => setActiveTab("live")}
          >
            <div className="classes-kpi-info">
              <span className="classes-kpi-label">Live Now</span>
              <span className="classes-kpi-val" style={{ color: "#dc2626" }}>
                {data.stats.live}
              </span>
              <span className="classes-kpi-sub">
                {data.stats.live > 0 ? "Sessions in progress" : "No live room right now"}
              </span>
            </div>
            <div className="classes-kpi-icon-wrap kpi-icon-red">
              <Video size={22} />
            </div>
          </div>

          <div
            className="classes-kpi-card"
            style={{ cursor: "pointer" }}
            onClick={() => setActiveTab("upcoming")}
          >
            <div className="classes-kpi-info">
              <span className="classes-kpi-label">Upcoming Scheduled</span>
              <span className="classes-kpi-val" style={{ color: "#2563eb" }}>
                {data.stats.upcoming}
              </span>
              <span className="classes-kpi-sub">Next scheduled sessions</span>
            </div>
            <div className="classes-kpi-icon-wrap kpi-icon-blue">
              <Clock size={22} />
            </div>
          </div>

          <div
            className="classes-kpi-card"
            style={{ cursor: "pointer" }}
            onClick={() => setActiveTab("previous")}
          >
            <div className="classes-kpi-info">
              <span className="classes-kpi-label">Previous / Recorded</span>
              <span className="classes-kpi-val" style={{ color: "#7c3aed" }}>
                {data.stats.previous}
              </span>
              <span className="classes-kpi-sub">Available for revision</span>
            </div>
            <div className="classes-kpi-icon-wrap kpi-icon-purple">
              <PlayCircle size={22} />
            </div>
          </div>

          <div
            className="classes-kpi-card"
            style={{ cursor: "pointer" }}
            onClick={() => setActiveTab("all")}
          >
            <div className="classes-kpi-info">
              <span className="classes-kpi-label">Total Classes</span>
              <span className="classes-kpi-val">{data.stats.total}</span>
              <span className="classes-kpi-sub">Curriculum sessions</span>
            </div>
            <div className="classes-kpi-icon-wrap kpi-icon-slate">
              <CheckCircle2 size={22} />
            </div>
          </div>
        </div>

        {/* Filter Toolbar: Tabs + Search + Batch Filter */}
        <div className="classes-filter-bar">
          <div className="classes-tab-pills">
            <button
              onClick={() => setActiveTab("all")}
              className={`classes-tab-btn ${activeTab === "all" ? "active" : ""}`}
            >
              <span>All Classes</span>
              <span style={{ opacity: 0.85 }}>({data.stats.total})</span>
            </button>

            <button
              onClick={() => setActiveTab("live")}
              className={`classes-tab-btn ${activeTab === "live" ? "active" : ""}`}
            >
              <span className="live-pulse-dot" />
              <span>Live Now</span>
              <span style={{ opacity: 0.85 }}>({data.stats.live})</span>
            </button>

            <button
              onClick={() => setActiveTab("upcoming")}
              className={`classes-tab-btn ${activeTab === "upcoming" ? "active" : ""}`}
            >
              <Clock size={14} />
              <span>Upcoming</span>
              <span style={{ opacity: 0.85 }}>({data.stats.upcoming})</span>
            </button>

            <button
              onClick={() => setActiveTab("previous")}
              className={`classes-tab-btn ${activeTab === "previous" ? "active" : ""}`}
            >
              <PlayCircle size={14} />
              <span>Recorded Lectures</span>
              <span style={{ opacity: 0.85 }}>({data.stats.previous})</span>
            </button>
          </div>

          <div className="classes-filter-controls">
            <div className="classes-search-wrap">
              <Search size={15} className="classes-search-icon" />
              <input
                type="text"
                placeholder="Search class topic or batch..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="classes-search-input"
              />
            </div>

            {data.enrolled.batches && data.enrolled.batches.length > 1 && (
              <select
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                className="classes-select-input"
              >
                <option value="ALL">All Batches</option>
                {data.enrolled.batches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="classes-select-input"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {/* Classes Content */}
        {loading ? (
          <div className="empty-box" style={{ padding: "60px 20px" }}>
            <div className="profile-loading-spinner" style={{ margin: "0 auto 12px auto" }} />
            <div style={{ color: "var(--text-muted)", fontSize: "14px", fontWeight: "600" }}>
              Loading your scheduled & recorded classes...
            </div>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="empty-box" style={{ padding: "50px 20px" }}>
            <Video size={42} className="empty-icon" />
            <div className="empty-title">
              {activeTab === "live"
                ? "No Live Classes in Session"
                : activeTab === "upcoming"
                ? "No Upcoming Scheduled Sessions"
                : activeTab === "previous"
                ? "No Recorded Lessons Found"
                : "No Classes Match Your Filter"}
            </div>
            <div className="empty-desc">
              {activeTab === "live"
                ? "There are currently no active live classrooms. New live sessions will show up here as soon as they start."
                : "Check back later or change your search filter to see more sessions."}
            </div>
          </div>
        ) : (
          <div className="classes-card-grid">
            {filteredClasses.map((cls) => {
              const isLive = cls.category === "live";
              const isRecorded = cls.category === "completed";
              const isUpcoming = cls.category === "upcoming";

              return (
                <div key={cls.id} className="lecture-card">
                  <div>
                    {/* Top Status & Platform Pill */}
                    <div className="lecture-card-top">
                      {isLive ? (
                        <span className="lecture-status-badge status-badge-live">
                          <span className="live-pulse-dot" />
                          <span>LIVE NOW</span>
                        </span>
                      ) : isUpcoming ? (
                        <span className="lecture-status-badge status-badge-upcoming">
                          <Clock size={12} />
                          <span>SCHEDULED</span>
                        </span>
                      ) : (
                        <span className="lecture-status-badge status-badge-recorded">
                          <PlayCircle size={12} />
                          <span>RECORDED</span>
                        </span>
                      )}

                      <span className="lecture-platform-pill">
                        <Sparkles size={11} color="#2563eb" />
                        <span>{cls.platform}</span>
                      </span>
                    </div>

                    {/* Class Title */}
                    <h3 className="lecture-title" title={cls.title}>
                      {cls.title}
                    </h3>

                    {/* Class Batch Strip */}
                    <div className="lecture-meta-strip">
                      <span className="lecture-batch-tag">
                        Batch: {cls.batch_name ? cls.batch_name.split(",")[0] : "Assigned Batch"}
                      </span>
                      {cls.duration && (
                        <span style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>
                          {cls.duration}
                        </span>
                      )}
                    </div>

                    {/* Schedule Box */}
                    <div className="lecture-schedule-box">
                      <div className="lecture-schedule-item">
                        <Calendar size={13} />
                        <span>{cls.date}</span>
                      </div>
                      <div className="lecture-schedule-item">
                        <Clock size={13} />
                        <span>{cls.time}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="lecture-actions">
                    {/* If Live: Join Classroom */}
                    {isLive && cls.student_link && (
                      <button
                        type="button"
                        onClick={() => handleJoinClass(cls)}
                        className="lecture-btn-join lecture-btn-live"
                      >
                        <Video size={16} />
                        <span>Join Live Classroom</span>
                        <ExternalLink size={14} />
                      </button>
                    )}

                    {/* If Upcoming: Scheduled Join button */}
                    {isUpcoming && (
                      cls.student_link ? (
                        <button
                          type="button"
                          onClick={() => handleJoinClass(cls)}
                          className="lecture-btn-join"
                        >
                          <Video size={15} />
                          <span>Join Classroom</span>
                          <ExternalLink size={13} />
                        </button>
                      ) : (
                        <button
                          disabled
                          className="btn btn-secondary"
                          style={{ flex: 1, opacity: 0.7 }}
                        >
                          <Clock size={14} />
                          <span>Scheduled Session</span>
                        </button>
                      )
                    )}

                    {/* If Recorded: Watch Recording in Modal */}
                    {isRecorded && (
                      cls.recording_url ? (
                        <button
                          onClick={() =>
                            setActiveVideo({
                              title: cls.title,
                              batch: cls.batch_name,
                              url: cls.recording_url,
                              docUrl: cls.document_url,
                            })
                          }
                          className="lecture-btn-watch"
                        >
                          <PlayCircle size={16} />
                          <span>Watch Recording</span>
                        </button>
                      ) : cls.student_link ? (
                        <a
                          href={cls.student_link}
                          target="_blank"
                          rel="noreferrer"
                          className="lecture-btn-join"
                        >
                          <ExternalLink size={14} />
                          <span>Open Lesson Room</span>
                        </a>
                      ) : (
                        <button
                          disabled
                          className="btn btn-secondary"
                          style={{ flex: 1, opacity: 0.7 }}
                        >
                          <span>Session Concluded</span>
                        </button>
                      )
                    )}

                    {/* Lecture Notes Download / Document Link */}
                    {cls.document_url && (
                      <a
                        href={cls.document_url}
                        target="_blank"
                        rel="noreferrer"
                        className="lecture-btn-doc"
                        title="Download Lecture Notes / Presentation PDF"
                      >
                        <FileText size={16} />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Video Player Modal */}
        {activeVideo && (
          <div
            className="video-modal-backdrop"
            onClick={() => setActiveVideo(null)}
          >
            <div
              className="video-modal-container"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="video-modal-header">
                <div>
                  <h4 className="video-modal-title">{activeVideo.title}</h4>
                  {activeVideo.batch && (
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      Batch: {activeVideo.batch}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setActiveVideo(null)}
                  className="video-modal-close-btn"
                  title="Close Player"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="video-modal-player-wrap">
                {activeVideo.url.includes("youtube.com") ||
                activeVideo.url.includes("youtu.be") ? (
                  <iframe
                    src={getEmbedUrl(activeVideo.url)}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={activeVideo.url}
                    controls
                    autoPlay
                    style={{ width: "100%", height: "100%" }}
                  />
                )}
              </div>

              <div className="video-modal-footer">
                <span className="video-modal-meta">
                  High-definition lecture recording archive
                </span>
                <div className="video-modal-footer-btns">
                  {activeVideo.docUrl && (
                    <a
                      href={activeVideo.docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary"
                      style={{ fontSize: "12px", padding: "6px 12px" }}
                    >
                      <FileText size={13} />
                      <span>Lecture Notes</span>
                    </a>
                  )}
                  <a
                    href={activeVideo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                    style={{ fontSize: "12px", padding: "6px 12px" }}
                  >
                    <ExternalLink size={13} />
                    <span>Open in External Tab</span>
                  </a>
                  <button
                    onClick={() => setActiveVideo(null)}
                    className="btn btn-primary"
                    style={{ fontSize: "12px", padding: "6px 14px" }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default LiveClassesPage;
