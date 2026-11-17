import React, { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Eye,
  BookOpen,
  Layers,
  Users,
  Search,
  RotateCw,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
  Calendar,
  Hash,
  User,
  Banknote,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Trash2,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import {
  showUnhideConfirm,
  showConfirm,
  showSuccess,
  showError,
  showToast,
} from "../utils/sweetalert";
import "./HiddenItemsPage.css";

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const PERMANENT_DELETE_CONFIG = {
  courses: {
    singular: "Course",
    plural: "course(s)",
    getName: (c) => c.coursename || `Course #${c.ID}`,
    singleWarning:
      "all associated batches, enrolled students, payments, fee records, attendance, classes, LMS subjects, lessons, quizzes, assignments, and tests",
    bulkWarning:
      "all associated batches, enrolled students, payments, attendance, classes, LMS lessons, quizzes, assignments, and tests",
    singleApi: (id) => crmAPI.permanentDeleteCourse(id),
    bulkApi: (ids) => crmAPI.bulkPermanentDeleteCourses(ids),
  },
  batches: {
    singular: "Batch",
    plural: "batch(es)",
    getName: (b) => b.batchname || `Batch #${b.ID}`,
    singleWarning:
      "all enrolled students, fee & payment records, attendance, class schedules, LMS tests, quizzes, lessons, and materials",
    bulkWarning:
      "all enrolled students, payments, attendance, class schedules, LMS tests, quizzes, lessons, and materials",
    singleApi: (id) => crmAPI.permanentDeleteBatch(id),
    bulkApi: (ids) => crmAPI.bulkPermanentDeleteBatches(ids),
  },
  students: {
    singular: "Student",
    plural: "student(s)",
    getName: (s) => s.name || `Student #${s.ID}`,
    singleWarning:
      "their enrollments, payments, outstanding fees, attendance, assignment submissions, quiz attempts, and test results",
    bulkWarning:
      "their enrollments, payments, outstanding fees, attendance, submissions, quiz attempts, and test results",
    singleApi: (id) => crmAPI.permanentDeleteStudent(id),
    bulkApi: (ids) => crmAPI.bulkPermanentDeleteStudents(ids),
  },
};

const HiddenItemsPage = () => {
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    queryTab && ["courses", "batches", "students"].includes(queryTab) ? queryTab : "courses"
  );

  useEffect(() => {
    const currentTab = searchParams.get("tab");
    if (currentTab && ["courses", "batches", "students"].includes(currentTab)) {
      setActiveTab(currentTab);
    }
  }, [searchParams]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  // Data states
  const [stats, setStats] = useState({
    hiddenCourses: 0,
    hiddenBatches: 0,
    hiddenStudents: 0,
    totalHidden: 0,
  });
  const [hiddenCourses, setHiddenCourses] = useState([]);
  const [hiddenBatches, setHiddenBatches] = useState([]);
  const [hiddenStudents, setHiddenStudents] = useState([]);

  // Fetch all hidden items
  const fetchHiddenData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await crmAPI.getHiddenItems();
      const data = res.data || {};
      if (data.success) {
        setStats(data.stats || {});
        setHiddenCourses(data.hiddenCourses || []);
        setHiddenBatches(data.hiddenBatches || []);
        setHiddenStudents(data.hiddenStudents || []);
      }
    } catch (err) {
      console.error("Error fetching hidden items:", err);
      showError("Failed to fetch hidden records from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHiddenData();
  }, []);

  // Clear selection on tab change
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedIds([]);
    setSearch("");
  };

  // Filtered lists based on search
  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hiddenCourses;
    return hiddenCourses.filter(
      (c) =>
        String(c.ID).includes(q) ||
        (c.coursename || "").toLowerCase().includes(q) ||
        (c.tagline || "").toLowerCase().includes(q) ||
        (c.staff_name || "").toLowerCase().includes(q)
    );
  }, [hiddenCourses, search]);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hiddenBatches;
    return hiddenBatches.filter(
      (b) =>
        String(b.ID).includes(q) ||
        (b.batchname || "").toLowerCase().includes(q) ||
        (b.coursename || "").toLowerCase().includes(q) ||
        (b.faculty || "").toLowerCase().includes(q) ||
        (b.center_name || "").toLowerCase().includes(q)
    );
  }, [hiddenBatches, search]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hiddenStudents;
    return hiddenStudents.filter(
      (s) =>
        String(s.ID).includes(q) ||
        String(s.student_id || "").toLowerCase().includes(q) ||
        (s.name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.contact || "").includes(q) ||
        (s.course || "").toLowerCase().includes(q) ||
        (s.batchname || "").toLowerCase().includes(q)
    );
  }, [hiddenStudents, search]);

  // Selection toggle
  const handleSelectAll = (e, currentList) => {
    if (e.target.checked) {
      setSelectedIds(currentList.map((item) => item.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Restore Single Course
  const handleRestoreCourse = async (course) => {
    const confirmed = await showUnhideConfirm({
      entityType: "course",
      entityName: course.coursename,
    });
    if (!confirmed) return;

    try {
      await crmAPI.unhideCourse(course.ID);
      showSuccess("Item restored successfully.");
      fetchHiddenData();
      setSelectedIds((prev) => prev.filter((id) => id !== course.ID));
    } catch (err) {
      console.error("Error restoring course:", err);
      showError("Failed to restore course.");
    }
  };

  // Bulk Restore Courses
  const handleBulkRestoreCourses = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showUnhideConfirm({
      entityType: "course",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkUnhideCourses(selectedIds);
      showSuccess("Item restored successfully.");
      setSelectedIds([]);
      fetchHiddenData();
    } catch (err) {
      console.error("Error bulk restoring courses:", err);
      showError("Failed to restore selected courses.");
    }
  };

  // Restore Single Batch
  const handleRestoreBatch = async (batch) => {
    const confirmed = await showUnhideConfirm({
      entityType: "batch",
      entityName: batch.batchname,
    });
    if (!confirmed) return;

    try {
      await crmAPI.unhideBatch(batch.ID);
      showSuccess("Item restored successfully.");
      fetchHiddenData();
      setSelectedIds((prev) => prev.filter((id) => id !== batch.ID));
    } catch (err) {
      console.error("Error restoring batch:", err);
      showError("Failed to restore batch.");
    }
  };

  // Bulk Restore Batches
  const handleBulkRestoreBatches = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showUnhideConfirm({
      entityType: "batch",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkUnhideBatches(selectedIds);
      showSuccess("Item restored successfully.");
      setSelectedIds([]);
      fetchHiddenData();
    } catch (err) {
      console.error("Error bulk restoring batches:", err);
      showError("Failed to restore selected batches.");
    }
  };

  // Restore Single Student
  const handleRestoreStudent = async (student) => {
    const confirmed = await showUnhideConfirm({
      entityType: "student",
      entityName: student.name,
    });
    if (!confirmed) return;

    try {
      await crmAPI.unhideStudent(student.ID);
      showSuccess("Item restored successfully.");
      fetchHiddenData();
      setSelectedIds((prev) => prev.filter((id) => id !== student.ID));
    } catch (err) {
      console.error("Error restoring student:", err);
      showError("Failed to restore student.");
    }
  };

  // Bulk Restore Students
  const handleBulkRestoreStudents = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showUnhideConfirm({
      entityType: "student",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkUnhideStudents(selectedIds);
      showSuccess("Item restored successfully.");
      setSelectedIds([]);
      fetchHiddenData();
    } catch (err) {
      console.error("Error bulk restoring students:", err);
      showError("Failed to restore selected students.");
    }
  };

  const [deletingKey, setDeletingKey] = useState(null);

  const handlePermanentDelete = async (entityKey, item) => {
    const cfg = PERMANENT_DELETE_CONFIG[entityKey];
    if (!cfg || !item?.ID) return;
    const itemName = cfg.getName(item);
    const confirmed = await showConfirm("", {
      title: `Permanently Delete ${cfg.singular}?`,
      html: `<p style="margin:0 0 8px">You are about to <strong>permanently delete</strong> ${cfg.singular.toLowerCase()} <strong>${escapeHtml(
        itemName
      )}</strong> and everything related to it (${cfg.singleWarning}).</p><p style="margin:0;color:#b91c1c;font-weight:600">This action cannot be undone.</p>`,
      confirmButtonText: "Delete Permanently",
      cancelButtonText: "Cancel",
    });
    if (!confirmed) return;

    const opKey = `${entityKey}-${item.ID}`;
    setDeletingKey(opKey);
    try {
      const res = await cfg.singleApi(item.ID);
      showSuccess(
        res?.data?.message ||
          `${cfg.singular} and all related records permanently deleted.`
      );
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      await fetchHiddenData();
    } catch (err) {
      console.error(`Error permanently deleting ${entityKey}:`, err);
      showError(
        err?.response?.data?.message ||
          `Failed to permanently delete ${cfg.singular.toLowerCase()}.`
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const handleBulkPermanentDelete = async () => {
    if (selectedIds.length === 0) return;
    const cfg = PERMANENT_DELETE_CONFIG[activeTab];
    if (!cfg) return;

    const confirmed = await showConfirm("", {
      title: `Permanently Delete ${selectedIds.length} ${cfg.plural}?`,
      html: `<p style="margin:0 0 8px">You are about to <strong>permanently delete</strong> <strong>${selectedIds.length}</strong> selected ${cfg.plural} and everything related to them (${cfg.bulkWarning}).</p><p style="margin:0;color:#b91c1c;font-weight:600">This action cannot be undone.</p>`,
      confirmButtonText: "Delete Permanently",
      cancelButtonText: "Cancel",
    });
    if (!confirmed) return;

    setDeletingKey(`bulk-${activeTab}`);
    try {
      const res = await cfg.bulkApi(selectedIds);
      showSuccess(
        res?.data?.message ||
          `Selected ${cfg.plural} and all related records permanently deleted.`
      );
      setSelectedIds([]);
      await fetchHiddenData();
    } catch (err) {
      console.error(`Error bulk permanently deleting ${activeTab}:`, err);
      showError(
        err?.response?.data?.message ||
          `Failed to permanently delete selected ${cfg.plural}.`
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const formatCurrency = (val) => {
    if (val === null || val === undefined || val === "" || isNaN(val)) return "₹0";
    return `₹${Number(val).toLocaleString("en-IN")}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <AdminLayout>
      <div className="hic-container">
        {/* Header Card */}
        <div className="hic-header-card">
          <div className="hic-header-left">
            <div className="hic-header-icon-box">
              <Trash2 size={24} />
            </div>
            <div>
              <h1 className="hic-title">Hidden Items Console</h1>
              <p className="hic-subtitle">
                Centralized registry of all hidden courses, batches, and students.
                Records are safely preserved and can be restored anytime with zero data loss.
              </p>
            </div>
          </div>
          <div className="hic-header-actions">
            <button
              type="button"
              className="hic-btn-action"
              onClick={() => fetchHiddenData(true)}
              title="Refresh hidden items from database"
            >
              <RotateCw size={15} className={refreshing ? "cv-spinning" : ""} />
              <span>Refresh</span>
            </button>
            <Link to="/courses" className="hic-btn-action" title="Back to Courses View">
              <BookOpen size={14} />
              <span>Courses</span>
            </Link>
            <Link to="/batch-details" className="hic-btn-action" title="Back to Batches View">
              <Layers size={14} />
              <span>Batches</span>
            </Link>
            <Link to="/students" className="hic-btn-action" title="Back to Students View">
              <Users size={14} />
              <span>Students</span>
            </Link>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="hic-kpi-grid">
          {/* Card 1: Hidden Courses */}
          <div
            className={`hic-kpi-card ${activeTab === "courses" ? "active" : ""}`}
            onClick={() => handleTabChange("courses")}
          >
            <div>
              <span className="hic-kpi-label">Hidden Courses</span>
              <div className="hic-kpi-value">{stats.hiddenCourses || 0}</div>
              <span className="hic-kpi-badge hic-badge-blue">
                <BookOpen size={11} /> Cascades to cohorts
              </span>
            </div>
            <div className="hic-kpi-icon-box hic-badge-blue">
              <BookOpen size={20} />
            </div>
          </div>

          {/* Card 2: Hidden Batches */}
          <div
            className={`hic-kpi-card ${activeTab === "batches" ? "active" : ""}`}
            onClick={() => handleTabChange("batches")}
          >
            <div>
              <span className="hic-kpi-label">Hidden Batches</span>
              <div className="hic-kpi-value">{stats.hiddenBatches || 0}</div>
              <span className="hic-kpi-badge hic-badge-purple">
                <Layers size={11} /> Cascades to students
              </span>
            </div>
            <div className="hic-kpi-icon-box hic-badge-purple">
              <Layers size={20} />
            </div>
          </div>

          {/* Card 3: Hidden Students */}
          <div
            className={`hic-kpi-card ${activeTab === "students" ? "active" : ""}`}
            onClick={() => handleTabChange("students")}
          >
            <div>
              <span className="hic-kpi-label">Hidden Students</span>
              <div className="hic-kpi-value">{stats.hiddenStudents || 0}</div>
              <span className="hic-kpi-badge hic-badge-teal">
                <Users size={11} /> Independent &amp; enrolled
              </span>
            </div>
            <div className="hic-kpi-icon-box hic-badge-teal">
              <Users size={20} />
            </div>
          </div>

          {/* Card 4: Total Preserved Records */}
          <div className="hic-kpi-card">
            <div>
              <span className="hic-kpi-label">Total Preserved</span>
              <div className="hic-kpi-value">{stats.totalHidden || 0}</div>
              <span className="hic-kpi-badge hic-badge-gray">
                <ShieldCheck size={11} /> 100% Zero Data Loss
              </span>
            </div>
            <div className="hic-kpi-icon-box hic-badge-gray">
              <ShieldCheck size={20} />
            </div>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="hic-nav-tabs">
          <button
            type="button"
            className={`hic-tab-btn ${activeTab === "courses" ? "active" : ""}`}
            onClick={() => handleTabChange("courses")}
          >
            <BookOpen size={16} />
            <span>Hidden Courses</span>
            <span className="hic-tab-count">{hiddenCourses.length}</span>
          </button>
          <button
            type="button"
            className={`hic-tab-btn ${activeTab === "batches" ? "active" : ""}`}
            onClick={() => handleTabChange("batches")}
          >
            <Layers size={16} />
            <span>Hidden Batches</span>
            <span className="hic-tab-count">{hiddenBatches.length}</span>
          </button>
          <button
            type="button"
            className={`hic-tab-btn ${activeTab === "students" ? "active" : ""}`}
            onClick={() => handleTabChange("students")}
          >
            <Users size={16} />
            <span>Hidden Students</span>
            <span className="hic-tab-count">{hiddenStudents.length}</span>
          </button>
        </div>

        {/* Table Card */}
        <div className="hic-table-card">
          {/* Toolbar */}
          <div className="hic-toolbar">
            <div className="hic-search-box">
              <Search size={15} color="#94a3b8" />
              <input
                type="text"
                placeholder={
                  activeTab === "courses"
                    ? "Search hidden courses by name, ID..."
                    : activeTab === "batches"
                    ? "Search hidden batches by name, faculty..."
                    : "Search hidden students by name, email, roll..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Bulk actions banner */}
            {selectedIds.length > 0 && (
              <div className="hic-bulk-banner">
                <span className="hic-bulk-pill">{selectedIds.length} selected</span>
                <button
                  type="button"
                  className="hic-btn-bulk-restore"
                  disabled={deletingKey !== null}
                  onClick={
                    activeTab === "courses"
                      ? handleBulkRestoreCourses
                      : activeTab === "batches"
                      ? handleBulkRestoreBatches
                      : handleBulkRestoreStudents
                  }
                >
                  <Eye size={14} />
                  <span>Restore Selected</span>
                </button>
                <button
                  type="button"
                  className="hic-btn-bulk-delete"
                  disabled={deletingKey !== null}
                  onClick={handleBulkPermanentDelete}
                >
                  <Trash2 size={14} />
                  <span>
                    {deletingKey === `bulk-${activeTab}`
                      ? "Deleting..."
                      : "Delete Permanently"}
                  </span>
                </button>
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    fontSize: "12px",
                  }}
                  onClick={() => setSelectedIds([])}
                >
                  Deselect
                </button>
              </div>
            )}
          </div>

          {/* Table Container */}
          <div className="hic-table-wrapper">
            {/* =================== TAB 1: COURSES =================== */}
            {activeTab === "courses" && (
              <table className="hic-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredCourses.length > 0 &&
                          selectedIds.length === filteredCourses.length
                        }
                        onChange={(e) => handleSelectAll(e, filteredCourses)}
                      />
                    </th>
                    <th style={{ width: "60px" }}>ID</th>
                    <th>Course Name &amp; Tagline</th>
                    <th>Fee Structure</th>
                    <th style={{ textAlign: "center" }}>Associated Batches</th>
                    <th style={{ textAlign: "center" }}>Enrolled Students</th>
                    <th>Date Hidden</th>
                    <th>Hidden Reason</th>
                    <th style={{ textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="hic-empty-state">
                          <div className="hic-empty-icon">
                            <ShieldCheck size={28} />
                          </div>
                          <div className="hic-empty-title">
                            {search ? "No matching hidden courses" : "No Hidden Courses"}
                          </div>
                          <p className="hic-empty-desc">
                            {search
                              ? `No courses matched your query "${search}". Try clearing the search.`
                              : "All courses are active in CRM and LMS. Hiding a course from the Courses view will display it here for safe restoration."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredCourses.map((c) => (
                      <tr key={c.ID}>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(c.ID)}
                            onChange={() => handleToggleSelect(c.ID)}
                          />
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: "#64748b" }}>#{c.ID}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>
                            {c.coursename}
                          </div>
                          {c.tagline && (
                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                              {c.tagline}
                            </div>
                          )}
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: "#059669" }}>
                            {formatCurrency(c.fees)}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{
                              background: "#f1f5f9",
                              padding: "3px 8px",
                              borderRadius: "6px",
                              fontWeight: 700,
                            }}
                          >
                            {c.total_batches || 0}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{
                              background: "#f1f5f9",
                              padding: "3px 8px",
                              borderRadius: "6px",
                              fontWeight: 700,
                            }}
                          >
                            {c.total_students || 0}
                          </span>
                        </td>
                        <td style={{ color: "#64748b", fontSize: "12px" }}>
                          {formatDate(c.hidden_at)}
                        </td>
                        <td>
                          <span className="hic-reason-badge hic-reason-manual">
                            Direct Action
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div className="hic-action-group">
                            <button
                              type="button"
                              className="hic-btn-restore"
                              disabled={deletingKey !== null}
                              onClick={() => handleRestoreCourse(c)}
                              title="Restore course, batches, and students to active status"
                            >
                              <Eye size={13} />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              className="hic-btn-delete"
                              disabled={deletingKey !== null}
                              onClick={() => handlePermanentDelete("courses", c)}
                              title="Permanently delete course and all related batches, students, and records"
                            >
                              <Trash2 size={13} />
                              <span>
                                {deletingKey === `courses-${c.ID}` ? "Deleting..." : "Delete"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* =================== TAB 2: BATCHES =================== */}
            {activeTab === "batches" && (
              <table className="hic-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredBatches.length > 0 &&
                          selectedIds.length === filteredBatches.length
                        }
                        onChange={(e) => handleSelectAll(e, filteredBatches)}
                      />
                    </th>
                    <th style={{ width: "60px" }}>ID</th>
                    <th>Batch Name</th>
                    <th>Parent Course</th>
                    <th>Faculty &amp; Center</th>
                    <th style={{ textAlign: "center" }}>Enrolled Students</th>
                    <th>Date Hidden</th>
                    <th>Hidden Reason</th>
                    <th style={{ textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBatches.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="hic-empty-state">
                          <div className="hic-empty-icon">
                            <ShieldCheck size={28} />
                          </div>
                          <div className="hic-empty-title">
                            {search ? "No matching hidden batches" : "No Hidden Batches"}
                          </div>
                          <p className="hic-empty-desc">
                            {search
                              ? `No batches matched your query "${search}". Try clearing the search.`
                              : "All batches are active in CRM and LMS. Hiding a batch from Batch Details will display it here for safe restoration."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map((b) => (
                      <tr key={b.ID}>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(b.ID)}
                            onChange={() => handleToggleSelect(b.ID)}
                          />
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: "#64748b" }}>#{b.ID}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>
                            {b.batchname}
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            {b.batch_type || "Regular"} • {b.year || "2026-27"}
                          </div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: "#2563eb" }}>
                            {b.coursename || "—"}
                          </span>
                        </td>
                        <td>
                          <div>{b.faculty || "Senior Faculty"}</div>
                          {b.center_name && (
                            <div style={{ fontSize: "11px", color: "#64748b" }}>
                              {b.center_name}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{
                              background: "#f1f5f9",
                              padding: "3px 8px",
                              borderRadius: "6px",
                              fontWeight: 700,
                            }}
                          >
                            {b.enrolled_students || 0}
                          </span>
                        </td>
                        <td style={{ color: "#64748b", fontSize: "12px" }}>
                          {formatDate(b.hidden_at)}
                        </td>
                        <td>
                          {b.hidden_reason === "course" ? (
                            <span className="hic-reason-badge hic-reason-course" title={`Hidden automatically when parent course #${b.hidden_parent_id || ''} was hidden`}>
                              Cascaded from Course
                            </span>
                          ) : (
                            <span className="hic-reason-badge hic-reason-manual">
                              Direct Batch Action
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div className="hic-action-group">
                            <button
                              type="button"
                              className="hic-btn-restore"
                              disabled={deletingKey !== null}
                              onClick={() => handleRestoreBatch(b)}
                              title="Restore batch and enrolled students to active status"
                            >
                              <Eye size={13} />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              className="hic-btn-delete"
                              disabled={deletingKey !== null}
                              onClick={() => handlePermanentDelete("batches", b)}
                              title="Permanently delete batch and all enrolled students and records"
                            >
                              <Trash2 size={13} />
                              <span>
                                {deletingKey === `batches-${b.ID}` ? "Deleting..." : "Delete"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* =================== TAB 3: STUDENTS =================== */}
            {activeTab === "students" && (
              <table className="hic-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredStudents.length > 0 &&
                          selectedIds.length === filteredStudents.length
                        }
                        onChange={(e) => handleSelectAll(e, filteredStudents)}
                      />
                    </th>
                    <th style={{ width: "70px" }}>Roll / ID</th>
                    <th>Student Name &amp; Contact</th>
                    <th>Assigned Course</th>
                    <th>Assigned Batch</th>
                    <th>Net Fee / Paid</th>
                    <th>Date Hidden</th>
                    <th>Hidden Reason</th>
                    <th style={{ textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="hic-empty-state">
                          <div className="hic-empty-icon">
                            <ShieldCheck size={28} />
                          </div>
                          <div className="hic-empty-title">
                            {search ? "No matching hidden students" : "No Hidden Students"}
                          </div>
                          <p className="hic-empty-desc">
                            {search
                              ? `No students matched your query "${search}". Try clearing the search.`
                              : "All student records are active in directories and attendance rosters."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.ID}>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(s.ID)}
                            onChange={() => handleToggleSelect(s.ID)}
                          />
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: "#64748b" }}>
                            {s.student_id ? `#${s.student_id}` : `#${s.ID}`}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>
                            {s.name}
                          </div>
                          <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                            {s.contact || s.email || "—"}
                          </div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: "#2563eb" }}>
                            {s.course || "—"}
                          </span>
                        </td>
                        <td>
                          <span style={{ color: "#475569" }}>
                            {s.batchname || "—"}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: "#0f172a" }}>
                            {formatCurrency(s.net_fee || s.total_fee)}
                          </div>
                          <div style={{ fontSize: "11px", color: "#059669" }}>
                            Paid: {formatCurrency(s.paid_amount)}
                          </div>
                        </td>
                        <td style={{ color: "#64748b", fontSize: "12px" }}>
                          {formatDate(s.hidden_at)}
                        </td>
                        <td>
                          {s.hidden_reason === "course" ? (
                            <span className="hic-reason-badge hic-reason-course" title={`Hidden automatically when course #${s.hidden_parent_id || ''} was hidden`}>
                              Course Cascade
                            </span>
                          ) : s.hidden_reason === "batch" ? (
                            <span className="hic-reason-badge hic-reason-batch" title={`Hidden automatically when batch #${s.hidden_parent_id || ''} was hidden`}>
                              Batch Cascade
                            </span>
                          ) : (
                            <span className="hic-reason-badge hic-reason-manual">
                              Independent Hide
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div className="hic-action-group">
                            <button
                              type="button"
                              className="hic-btn-restore"
                              disabled={deletingKey !== null}
                              onClick={() => handleRestoreStudent(s)}
                              title="Restore student to active directory"
                            >
                              <Eye size={13} />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              className="hic-btn-delete"
                              disabled={deletingKey !== null}
                              onClick={() => handlePermanentDelete("students", s)}
                              title="Permanently delete student and all related enrollments, payments, and records"
                            >
                              <Trash2 size={13} />
                              <span>
                                {deletingKey === `students-${s.ID}` ? "Deleting..." : "Delete"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default HiddenItemsPage;

