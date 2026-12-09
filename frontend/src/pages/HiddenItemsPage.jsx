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
  X,
  FileText,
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
import { formatDateTime } from "../utils/dateUtils";
import "./CoursesView.css";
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
  admissions: {
    singular: "Admission",
    plural: "admission(s)",
    getName: (a) => a.admission_no || a.course || `Admission #${a.ID || a.id}`,
    singleWarning:
      "this specific admission enrollment and course linkage (student profile is preserved)",
    bulkWarning:
      "these specific admission enrollments and course linkages (student profiles are preserved)",
    singleApi: (id) => crmAPI.permanentDeleteAdmission(id),
    bulkApi: (ids) => crmAPI.bulkPermanentDeleteAdmissions(ids),
  },
  tests: {
    singular: "Test",
    plural: "test(s)",
    getName: (t) => t.test_name || `Test #${t.id}`,
    singleWarning:
      "all sections, questions, comprehensions, student attempts, and results for this test",
    bulkWarning:
      "all sections, questions, comprehensions, student attempts, and results for these tests",
    singleApi: (id) => crmAPI.permanentDeleteTest(id),
    bulkApi: (ids) => crmAPI.bulkPermanentDeleteTests(ids),
  },
};

const HiddenItemsPage = () => {
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    queryTab && ["courses", "batches", "students", "admissions", "tests"].includes(queryTab) ? queryTab : "courses"
  );

  useEffect(() => {
    const currentTab = searchParams.get("tab");
    if (currentTab && ["courses", "batches", "students", "admissions", "tests"].includes(currentTab)) {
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
    hiddenAdmissions: 0,
    hiddenTests: 0,
    totalHidden: 0,
  });
  const [hiddenCourses, setHiddenCourses] = useState([]);
  const [hiddenBatches, setHiddenBatches] = useState([]);
  const [hiddenStudents, setHiddenStudents] = useState([]);
  const [hiddenAdmissions, setHiddenAdmissions] = useState([]);
  const [hiddenTests, setHiddenTests] = useState([]);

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
        setHiddenAdmissions(data.admissions || data.hiddenAdmissions || []);
        setHiddenTests(data.hiddenTests || []);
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

  const filteredAdmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hiddenAdmissions;
    return hiddenAdmissions.filter(
      (a) =>
        String(a.ID || a.id).includes(q) ||
        (a.admission_no || "").toLowerCase().includes(q) ||
        (a.student_name || "").toLowerCase().includes(q) ||
        (a.student_profile_name || "").toLowerCase().includes(q) ||
        (a.student_code || "").toLowerCase().includes(q) ||
        (a.email || "").toLowerCase().includes(q) ||
        (a.contact || "").includes(q) ||
        (a.course || "").toLowerCase().includes(q) ||
        (a.batch_name || "").toLowerCase().includes(q) ||
        (a.branchname || "").toLowerCase().includes(q)
    );
  }, [hiddenAdmissions, search]);

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hiddenTests;
    return hiddenTests.filter(
      (t) =>
        String(t.id || t.ID).includes(q) ||
        (t.test_name || "").toLowerCase().includes(q) ||
        (t.course_name || "").toLowerCase().includes(q)
    );
  }, [hiddenTests, search]);

  // Restore Single Test
  const handleRestoreTest = async (test) => {
    const confirmed = await showUnhideConfirm({
      entityType: "test",
      entityName: test.test_name,
    });
    if (!confirmed) return;

    try {
      await crmAPI.unhideTest(test.id || test.ID);
      showSuccess("Test restored successfully.");
      fetchHiddenData();
      setSelectedIds((prev) => prev.filter((id) => id !== (test.id || test.ID)));
    } catch (err) {
      console.error("Error restoring test:", err);
      showError("Failed to restore test.");
    }
  };

  // Bulk Restore Tests
  const handleBulkRestoreTests = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showUnhideConfirm({
      entityType: "test",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkUnhideTests(selectedIds);
      showSuccess("Selected tests restored successfully.");
      setSelectedIds([]);
      fetchHiddenData();
    } catch (err) {
      console.error("Error bulk restoring tests:", err);
      showError("Failed to restore selected tests.");
    }
  };

  // Selection toggle
  const handleSelectAll = (e, currentList) => {
    if (e.target.checked) {
      setSelectedIds(currentList.map((item) => item.ID || item.id));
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

  // Restore Single Admission
  const handleRestoreAdmission = async (adm) => {
    const admissionId = adm.ID || adm.id;
    const confirmed = await showUnhideConfirm({
      entityType: "admission",
      entityName: adm.admission_no || adm.course || `Admission #${admissionId}`,
    });
    if (!confirmed) return;

    try {
      await crmAPI.unhideAdmission(admissionId);
      showSuccess("Admission restored successfully.");
      fetchHiddenData();
      setSelectedIds((prev) => prev.filter((id) => id !== admissionId));
    } catch (err) {
      console.error("Error restoring admission:", err);
      showError("Failed to restore admission.");
    }
  };

  // Bulk Restore Admissions
  const handleBulkRestoreAdmissions = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showUnhideConfirm({
      entityType: "admission",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkUnhideAdmissions(selectedIds);
      showSuccess("Selected admissions restored successfully.");
      setSelectedIds([]);
      fetchHiddenData();
    } catch (err) {
      console.error("Error bulk restoring admissions:", err);
      showError("Failed to restore selected admissions.");
    }
  };

  const [deletingKey, setDeletingKey] = useState(null);

  const handlePermanentDelete = async (entityKey, item) => {
    const cfg = PERMANENT_DELETE_CONFIG[entityKey];
    const itemId = item?.ID || item?.id;
    if (!cfg || !itemId) return;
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

    const opKey = `${entityKey}-${itemId}`;
    setDeletingKey(opKey);
    try {
      const res = await cfg.singleApi(itemId);
      showSuccess(
        res?.data?.message ||
        `${cfg.singular} and all related records permanently deleted.`
      );
      setSelectedIds((prev) => prev.filter((id) => id !== itemId));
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

  const formatDate = (dateStr) => formatDateTime(dateStr);

  const hiddenActions = (
    <div className="lead-header-actions">
      <Link to="/courses" className="btn-dash-refresh" title="Back to Courses View">
        <BookOpen size={13} />
        <span>Courses</span>
      </Link>
      <Link to="/batch-details" className="btn-dash-refresh" title="Back to Batches View">
        <Layers size={13} />
        <span>Batches</span>
      </Link>
      <Link to="/students" className="btn-dash-refresh" title="Back to Students View">
        <Users size={13} />
        <span>Students</span>
      </Link>
      <Link to="/admissions" className="btn-dash-refresh" title="Back to Admissions View">
        <Banknote size={13} />
        <span>Admissions</span>
      </Link>
      <button
        type="button"
        className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
        onClick={() => fetchHiddenData(true)}
        title="Refresh hidden items from database"
      >
        <RotateCw size={16} />
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Hidden Items Console"
      subtitle="Centralized registry of all hidden courses, batches, students, and admissions."
      actions={hiddenActions}
      hideBreadcrumbTrail={true}
    >
      <div className="hic-container">


        {/* Dynamic KPI Metric Summary Cards matching Students, Received Fee & Outstanding Fee pages */}
        <div className="cv-kpi-grid">
          {/* Card 1: Hidden Courses */}
          <div
            className={`cv-kpi-card cv-card-blue ${activeTab === "courses" ? "cv-card-selected" : ""}`}
            onClick={() => handleTabChange("courses")}
            role="button"
            tabIndex={0}
            title="Click to view hidden courses"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN COURSES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{Number(stats.hiddenCourses || 0).toLocaleString("en-IN")}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <BookOpen size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Hidden Batches */}
          <div
            className={`cv-kpi-card cv-card-purple ${activeTab === "batches" ? "cv-card-selected-purple" : ""}`}
            onClick={() => handleTabChange("batches")}
            role="button"
            tabIndex={0}
            title="Click to view hidden batches"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN BATCHES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">{Number(stats.hiddenBatches || 0).toLocaleString("en-IN")}</div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <Layers size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Hidden Students */}
          <div
            className={`cv-kpi-card cv-card-deleted cv-card-red ${activeTab === "students" ? "cv-card-selected-red" : ""}`}
            onClick={() => handleTabChange("students")}
            role="button"
            tabIndex={0}
            title="Click to view hidden students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-deleted">{Number(stats.hiddenStudents || 0).toLocaleString("en-IN")}</div>
              <div className="cv-kpi-icon-box cv-box-deleted">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Hidden Admissions */}
          <div
            className={`cv-kpi-card cv-card-green ${activeTab === "admissions" ? "cv-card-selected-green" : ""}`}
            onClick={() => handleTabChange("admissions")}
            role="button"
            tabIndex={0}
            title="Click to view hidden admissions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN ADMISSIONS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{Number(stats.hiddenAdmissions || 0).toLocaleString("en-IN")}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <Banknote size={20} />
              </div>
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
          <button
            type="button"
            className={`hic-tab-btn ${activeTab === "admissions" ? "active" : ""}`}
            onClick={() => handleTabChange("admissions")}
          >
            <Banknote size={16} />
            <span>Hidden Admissions</span>
            <span className="hic-tab-count">{hiddenAdmissions.length}</span>
          </button>
          <button
            type="button"
            className={`hic-tab-btn ${activeTab === "tests" ? "active" : ""}`}
            onClick={() => handleTabChange("tests")}
          >
            <FileText size={16} />
            <span>Archive Tests</span>
            <span className="hic-tab-count">{hiddenTests.length}</span>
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
                    : activeTab === "students"
                    ? "Search hidden students by name, email, roll..."
                    : activeTab === "tests"
                    ? "Search archived tests by name, course..."
                    : "Search hidden admissions by student, course, batch, admission no..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: "2px 4px",
                    display: "flex",
                    alignItems: "center",
                  }}
                  onClick={() => setSearch("")}
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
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
                      : activeTab === "students"
                      ? handleBulkRestoreStudents
                      : activeTab === "tests"
                      ? handleBulkRestoreTests
                      : handleBulkRestoreAdmissions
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
                          {search && (
                            <button
                              type="button"
                              className="hic-btn-action"
                              style={{ marginTop: "10px", display: "inline-flex", alignItems: "center", gap: "6px" }}
                              onClick={() => setSearch("")}
                            >
                              <RotateCw size={12} />
                              <span>Reset Search</span>
                            </button>
                          )}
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
                          {search && (
                            <button
                              type="button"
                              className="hic-btn-action"
                              style={{ marginTop: "10px", display: "inline-flex", alignItems: "center", gap: "6px" }}
                              onClick={() => setSearch("")}
                            >
                              <RotateCw size={12} />
                              <span>Reset Search</span>
                            </button>
                          )}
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
                          {search && (
                            <button
                              type="button"
                              className="hic-btn-action"
                              style={{ marginTop: "10px", display: "inline-flex", alignItems: "center", gap: "6px" }}
                              onClick={() => setSearch("")}
                            >
                              <RotateCw size={12} />
                              <span>Reset Search</span>
                            </button>
                          )}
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
            {/* =================== TAB 4: ADMISSIONS =================== */}
            {activeTab === "admissions" && (
              <table className="hic-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredAdmissions.length > 0 &&
                          selectedIds.length === filteredAdmissions.length
                        }
                        onChange={(e) => handleSelectAll(e, filteredAdmissions)}
                      />
                    </th>
                    <th style={{ width: "110px" }}>Admission No</th>
                    <th>Student Name &amp; Contact</th>
                    <th>Enrolled Course</th>
                    <th>Enrolled Batch</th>
                    <th>Fee Details</th>
                    <th>Date Hidden</th>
                    <th>Status</th>
                    <th style={{ textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdmissions.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="hic-empty-state">
                          <div className="hic-empty-icon">
                            <ShieldCheck size={28} />
                          </div>
                          <div className="hic-empty-title">
                            {search ? "No matching hidden admissions" : "No Hidden Admissions"}
                          </div>
                          <p className="hic-empty-desc">
                            {search
                              ? `No admissions matched your query "${search}". Try clearing the search.`
                              : "All admission records are active in the Admissions list."}
                          </p>
                          {search && (
                            <button
                              type="button"
                              className="hic-btn-action"
                              style={{ marginTop: "10px", display: "inline-flex", alignItems: "center", gap: "6px" }}
                              onClick={() => setSearch("")}
                            >
                              <RotateCw size={12} />
                              <span>Reset Search</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAdmissions.map((adm) => {
                      const admId = adm.ID || adm.id;
                      return (
                        <tr key={admId}>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(admId)}
                              onChange={() => handleToggleSelect(admId)}
                            />
                          </td>
                          <td>
                            <span style={{ fontWeight: 700, color: "#64748b" }}>
                              {adm.admission_no ? adm.admission_no : `#${admId}`}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>
                              {adm.student_name || adm.student_profile_name || "—"}
                            </div>
                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                              {adm.contact || adm.email || "—"}
                            </div>
                          </td>
                          <td>
                            <span style={{ fontWeight: 600, color: "#2563eb" }}>
                              {adm.course || "—"}
                            </span>
                          </td>
                          <td>
                            <span style={{ color: "#475569" }}>
                              {adm.batch_name || "—"}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: "#0f172a" }}>
                              {formatCurrency(adm.net_fee || adm.total_fee)}
                            </div>
                            <div style={{ fontSize: "11px", color: "#059669" }}>
                              Paid: {formatCurrency(adm.paid_amount)}
                            </div>
                          </td>
                          <td style={{ color: "#64748b", fontSize: "12px" }}>
                            {formatDate(adm.hidden_at)}
                          </td>
                          <td>
                            {adm.hidden_reason === "student" ? (
                              <span className="hic-reason-badge hic-reason-course" style={{ background: "#fef3c7", color: "#92400e" }} title={`Cascaded automatically when parent student #${adm.hidden_parent_id || ''} was hidden`}>
                                Cascaded from Student
                              </span>
                            ) : (
                              <span className="hic-reason-badge hic-reason-manual">
                                Direct Admission Action
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="hic-action-group">
                              <button
                                type="button"
                                className="hic-btn-restore"
                                disabled={deletingKey !== null}
                                onClick={() => handleRestoreAdmission(adm)}
                                title="Restore admission to active status"
                              >
                                <Eye size={13} />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                className="hic-btn-delete"
                                disabled={deletingKey !== null}
                                onClick={() => handlePermanentDelete("admissions", adm)}
                                title="Permanently delete this admission record"
                              >
                                <Trash2 size={13} />
                                <span>
                                  {deletingKey === `admissions-${admId}` ? "Deleting..." : "Delete"}
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* 5. ARCHIVE TESTS TABLE */}
            {!loading && activeTab === "tests" && (
              <table className="hic-table">
                <thead>
                  <tr>
                    <th style={{ width: "42px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredTests.length > 0 &&
                          selectedIds.length === filteredTests.length
                        }
                        onChange={(e) => handleSelectAll(e, filteredTests)}
                      />
                    </th>
                    <th>Test Name</th>
                    <th>Course</th>
                    <th>Questions</th>
                    <th>Marks &amp; Duration</th>
                    <th>Archived / Hidden Date</th>
                    <th style={{ textAlign: "center" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTests.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="hic-empty">
                          <FileText size={32} color="#94a3b8" />
                          <h4>No Archived Tests</h4>
                          <p>Any archived or hidden test papers from Test Series will appear here.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredTests.map((t) => {
                      const testId = t.id || t.ID;
                      const qCount = Number(t.actual_question_count || t.total_questions || 0);
                      return (
                        <tr key={testId}>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(testId)}
                              onChange={() => handleToggleSelect(testId)}
                            />
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>
                              {t.test_name || `Test #${testId}`}
                            </div>
                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                              ID #{testId} · {Number(t.test_type) === 2 ? "Creative, Non-Creative" : Number(t.test_type) === 1 ? "Creative" : "Non-Creative"}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600, color: "#0369a1" }}>
                            {t.course_name || "General"}
                          </td>
                          <td style={{ fontWeight: 600 }}>{qCount} Qs</td>
                          <td style={{ fontSize: "12px", color: "#475569" }}>
                            {t.total_marks || 0} Marks · {t.duration_minutes || 60} mins
                          </td>
                          <td style={{ color: "#64748b", fontSize: "12px" }}>
                            {formatDate(t.hidden_at)}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="hic-action-group">
                              <button
                                type="button"
                                className="hic-btn-restore"
                                disabled={deletingKey !== null}
                                onClick={() => handleRestoreTest(t)}
                                title="Restore test to Test Series"
                              >
                                <Eye size={13} />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                className="hic-btn-delete"
                                disabled={deletingKey !== null}
                                onClick={() => handlePermanentDelete("tests", t)}
                                title="Permanently delete this test"
                              >
                                <Trash2 size={13} />
                                <span>
                                  {deletingKey === `tests-${testId}` ? "Deleting..." : "Delete"}
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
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

