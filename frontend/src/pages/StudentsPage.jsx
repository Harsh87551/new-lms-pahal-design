import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  PlusCircle,
  UserPlus,
  Calendar,
  Building2,
  ToggleRight,
  Search,
  RotateCcw,
  CreditCard,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  XCircle,
  TrendingUp,
  AlertCircle,
  Hash,
  Phone,
  Clock,
  Sparkles,
  Key,
  Trash2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI, dashboardAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./CoursesView.css";
import "./StudentsPage.css";

// Diverse, harmonious color palettes for student avatar badges (matching CoursesView)
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Royal Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Emerald Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Electric Purple
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" }, // Coral Orange
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" }, // Berry Pink
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" }, // Teal
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" }, // Amber Gold
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" }, // Indigo
  { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" }, // Crimson Rose
  { bg: "#ecfeff", color: "#0e7490", border: "#a5f3fc" }, // Cyan Ocean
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

const getInitials = (name) => {
  if (!name) return "ST";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const formatDateDisplay = (dateStr) => {
  if (!dateStr) return "";
  try {
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      const parts = dateStr.slice(0, 10).split("-");
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      }
    }
    if (/^\d{2}\/\d{2}\/\d{4}/.test(dateStr)) {
      const [day, month, rest] = dateStr.split("/");
      const year = rest.split(",")[0].trim();
      const monthNames = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
      ];
      const mIdx = parseInt(month, 10) - 1;
      return `${day} ${monthNames[mIdx] || "Sep"} ${year}`;
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
  } catch {
    // fallback
  }
  return dateStr;
};

const StudentsPage = () => {
  const navigate = useNavigate();

  // Main Data States
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dynamic Operational Settings
  const [branches, setBranches] = useState([]);
  const [coursesList, setCoursesList] = useState([]);
  const [batchesList, setBatchesList] = useState([]);

  // Filter Bar States
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const debouncedSearchKeyword = useDebounce(searchKeyword, 400);

  // Checkbox Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // React Select Options
  const branchOptions = useMemo(
    () => [
      { value: "", label: "All branches" },
      ...branches.map((b) => ({ value: String(b.ID), label: b.branchname })),
    ],
    [branches]
  );

  const courseOptions = useMemo(
    () => [
      { value: "", label: "All Courses" },
      ...coursesList.map((c) => ({ value: c.name, label: c.name })),
    ],
    [coursesList]
  );

  const statusOptions = useMemo(
    () => [
      { value: "", label: "All Students" },
      { value: "1", label: "Active" },
      { value: "0", label: "Inactive" },
    ],
    []
  );

  const paymentModeOptions = [
    { value: "Cash", label: "Cash" },
    { value: "UPI / QR", label: "UPI / QR" },
    { value: "Net Banking", label: "Net Banking" },
    { value: "Credit / Debit Card", label: "Credit / Debit Card" },
    { value: "Cheque", label: "Cheque" },
  ];

  // Modal: Fee Details
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeStudent, setFeeStudent] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentModeInput, setPaymentModeInput] = useState("Cash");

  // Modal: + Course Enrollment
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseStudent, setCourseStudent] = useState(null);
  const [newCourseName, setNewCourseName] = useState("");
  const [newBatchName, setNewBatchName] = useState("");
  const [newCourseFee, setNewCourseFee] = useState("0");
  const [newPaidAmount, setNewPaidAmount] = useState("0");

  // Load Operational Settings
  const loadOperationalSettings = useCallback(async () => {
    try {
      const [bRes, sRes] = await Promise.all([
        dashboardAPI.getBranches(),
        crmAPI.getOperationalSettings(),
      ]);
      if (bRes.data?.success && Array.isArray(bRes.data.branches)) {
        setBranches(bRes.data.branches);
      } else if (sRes.data?.success && Array.isArray(sRes.data.branches)) {
        setBranches(sRes.data.branches);
      }
      if (sRes.data?.success) {
        if (Array.isArray(sRes.data.courses)) {
          setCoursesList(
            sRes.data.courses.map((c) => ({
              id: c.ID,
              name: c.coursename || c.name || `Course #${c.ID}`,
              fee: c.fees || c.total_fee || 0,
            }))
          );
        }
        if (Array.isArray(sRes.data.batches)) {
          setBatchesList(
            sRes.data.batches.map((b) => ({
              id: b.ID,
              name: b.batchname || b.name || `Batch #${b.ID}`,
              course: b.course,
            }))
          );
        }
      }
    } catch (err) {
      console.error("Error loading operational settings:", err);
    }
  }, []);

  // Fetch student directory records from API
  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 300 };
      if (debouncedSearchKeyword.trim()) params.search = debouncedSearchKeyword.trim();
      if (selectedBranch && selectedBranch !== "all") params.branchid = selectedBranch;
      if (selectedStatus !== "") params.status = selectedStatus;
      if (selectedCourse && selectedCourse !== "all") params.course = selectedCourse;
      if (startDate) params.startdate = startDate;
      if (endDate) params.enddate = endDate;
      const res = await crmAPI.getStudents(params);
      if (res.data?.success) {
        setStudents(res.data.students || []);
      } else {
        setStudents([]);
      }
    } catch (e) {
      console.error("Error fetching students:", e);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearchKeyword, selectedBranch, selectedStatus, selectedCourse, startDate, endDate]);

  useEffect(() => {
    loadOperationalSettings();
    fetchStudents();
  }, [loadOperationalSettings, fetchStudents]);

  // Canonical student ID map
  const canonicalStudentIdMap = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      const sid = s.student_id ? String(s.student_id).trim() : "";
      if (sid) {
        if (s.contact) map.set(s.contact.trim(), sid);
        if (s.name) map.set(s.name.trim().toLowerCase(), sid);
        if (s.email) map.set(s.email.trim().toLowerCase(), sid);
      }
    });
    return map;
  }, [students]);

  const getCanonicalStudentId = useCallback(
    (student) => {
      if (!student) return "";
      const contactKey = student.contact ? String(student.contact).trim() : "";
      const nameKey = student.name ? String(student.name).trim().toLowerCase() : "";
      const emailKey = student.email ? String(student.email).trim().toLowerCase() : "";
      return (
        (contactKey && canonicalStudentIdMap.get(contactKey)) ||
        (nameKey && canonicalStudentIdMap.get(nameKey)) ||
        (emailKey && canonicalStudentIdMap.get(emailKey)) ||
        (student.student_id ? String(student.student_id).trim() : "")
      );
    },
    [canonicalStudentIdMap]
  );

  const alreadyTakenCourses = useMemo(() => {
    if (!courseStudent) return [];
    const sid = getCanonicalStudentId(courseStudent);
    return students.filter(
      (s) =>
        (sid && getCanonicalStudentId(s) === sid) ||
        (s.contact && courseStudent.contact && s.contact === courseStudent.contact) ||
        (s.name && courseStudent.name && s.name.toLowerCase() === courseStudent.name.toLowerCase())
    );
  }, [students, courseStudent, getCanonicalStudentId]);

  const feeStudentCourses = useMemo(() => {
    if (!feeStudent) return [];
    const sid = getCanonicalStudentId(feeStudent);
    return students.filter(
      (s) =>
        (sid && getCanonicalStudentId(s) === sid) ||
        (s.contact && feeStudent.contact && s.contact === feeStudent.contact) ||
        (s.name && feeStudent.name && s.name.toLowerCase() === feeStudent.name.toLowerCase())
    );
  }, [students, feeStudent, getCanonicalStudentId]);

  // KPI Statistics
  const totalCount = students.length;
  const activeCount = useMemo(
    () =>
      students.filter(
        (s) => s.status === 1 || s.status === "1" || s.status === undefined
      ).length,
    [students]
  );
  const inactiveCount = useMemo(
    () => students.filter((s) => s.status === 0 || s.status === "0").length,
    [students]
  );
  const uniqueCoursesCount = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.course && s.course.trim()) set.add(s.course.trim());
    });
    return set.size;
  }, [students]);

  const pctActive = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 100;

  // Client-side filtering logic
  const filteredStudents = useMemo(() => {
    return students.filter((item) => {
      if (debouncedSearchKeyword.trim()) {
        const s = debouncedSearchKeyword.toLowerCase();
        const matchesName = (item.name || "").toLowerCase().includes(s);
        const matchesContact = (item.contact || "").toLowerCase().includes(s);
        const matchesId = (item.student_id || "").toLowerCase().includes(s);
        const matchesCourse = (item.course || "").toLowerCase().includes(s);
        const matchesBatch = (item.batchname || "").toLowerCase().includes(s);
        const matchesEmail = (item.email || "").toLowerCase().includes(s);
        if (!matchesName && !matchesContact && !matchesId && !matchesCourse && !matchesBatch && !matchesEmail) {
          return false;
        }
      }
      if (selectedStatus !== "") {
        const itemStatus = item.status !== undefined && item.status !== null ? String(item.status) : "1";
        if (itemStatus !== selectedStatus) return false;
      }
      if (selectedBranch !== "" && selectedBranch !== "all") {
        if (String(item.branchid || "") !== String(selectedBranch)) return false;
      }
      if (selectedCourse !== "" && selectedCourse !== "all") {
        if ((item.course || "").toLowerCase() !== selectedCourse.toLowerCase()) return false;
      }
      if (startDate) {
        const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
        if (recDate && recDate < startDate) return false;
      }
      if (endDate) {
        const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
        if (recDate && recDate > endDate) return false;
      }
      return true;
    });
  }, [students, debouncedSearchKeyword, selectedStatus, selectedBranch, selectedCourse, startDate, endDate]);

  // Reset pagination when filter criteria change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchKeyword, selectedStatus, selectedBranch, selectedCourse, startDate, endDate]);

  // Pagination calculations
  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredStudents.length /
        (pageSize === "all" ? filteredStudents.length || 1 : pageSize)
    )
  );

  const paginatedStudents = useMemo(() => {
    if (pageSize === "all") return filteredStudents;
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  // Checkbox Selection
  const isAllSelected =
    paginatedStudents.length > 0 &&
    paginatedStudents.every((s) => selectedIds.includes(s.ID));

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const pageIds = paginatedStudents.map((s) => s.ID);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    } else {
      const pageIds = new Set(paginatedStudents.map((s) => s.ID));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setSelectedStatus("");
    } else if (filterType === "active") {
      setSelectedStatus((prev) => (prev === "1" ? "" : "1"));
    } else if (filterType === "inactive") {
      setSelectedStatus((prev) => (prev === "0" ? "" : "0"));
    } else if (filterType === "courses") {
      setSelectedCourse("");
    }
  };

  // Bulk Actions
  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) {
      showWarning("Please select at least one student record.");
      return;
    }
    const actionText =
      action === "Delete"
        ? "delete selected student(s)"
        : action === "ON"
        ? "set selected student(s) to Active"
        : "set selected student(s) to Inactive";
    const title =
      action === "Delete"
        ? "Confirm Delete"
        : action === "ON"
        ? "Confirm Activation"
        : "Confirm Deactivation";
    const confirmButtonText =
      action === "Delete"
        ? "Yes, Delete"
        : action === "ON"
        ? "Yes, Set Active"
        : "Yes, Set Inactive";

    const confirmed = await showConfirm(
      `Are you sure you want to ${actionText} (${selectedIds.length} record(s))?`,
      {
        title,
        confirmButtonText,
        isDanger: action !== "ON",
      }
    );
    if (!confirmed) {
      return;
    }
    try {
      await crmAPI.bulkStudents(selectedIds, action);
      const pastTense =
        action === "Delete"
          ? "deleted"
          : action === "ON"
          ? "set to Active"
          : "set to Inactive";
      showSuccess(`Selected student(s) ${pastTense} successfully.`);
    } catch (err) {
      console.error("Bulk action error:", err);
      showError("Failed to execute action on selected students.");
    }
    fetchStudents();
    setSelectedIds([]);
  };

  // Reset Filters
  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    setSelectedBranch("");
    setSelectedCourse("");
    setSelectedStatus("");
    setSearchKeyword("");
    setSelectedIds([]);
    setCurrentPage(1);
    fetchStudents();
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchStudents();
  };

  // Fee Details Modal
  const openFeeModal = (student) => {
    setFeeStudent(student);
    setPaymentAmount("");
    setPaymentModeInput("Cash");
    setFeeModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!feeStudent || !paymentAmount || Number(paymentAmount) <= 0) {
      showWarning("Please enter a valid payment amount.");
      return;
    }
    const currentPaid = Number(feeStudent.paid_amount || 0);
    const updatedPaid = currentPaid + Number(paymentAmount);
    const newPaymentStatus =
      updatedPaid >= Number(feeStudent.total_fee || 0) ? "Paid" : "Partial";
    try {
      await crmAPI.recordFeeReceipt({
        student_id: feeStudent.student_id || feeStudent.ID,
        amount: paymentAmount,
        payment_mode: paymentModeInput,
        name: feeStudent.name,
        contact: feeStudent.contact,
        course: feeStudent.course,
      });
    } catch {
      try {
        await crmAPI.updateStudent(feeStudent.ID, {
          paid_amount: String(updatedPaid),
          paymentstatus: newPaymentStatus,
        });
      } catch (err) {
        console.error("Error recording fee payment:", err);
      }
    }
    showSuccess(`Payment of ₹${Number(paymentAmount).toLocaleString()} recorded successfully for ${feeStudent.name}.`);
    fetchStudents();
    setFeeModalOpen(false);
  };

  // + Course Modal
  const openCourseModal = (student) => {
    const canonicalId =
      getCanonicalStudentId(student) || student.student_id || String(student.ID);
    setCourseStudent({
      ...student,
      student_id: canonicalId,
    });
    setNewCourseName(coursesList[0]?.name || "");
    setNewBatchName(batchesList[0]?.name || "");
    setNewCourseFee(coursesList[0]?.fee ? String(coursesList[0].fee) : "0");
    setNewPaidAmount("0");
    setCourseModalOpen(true);
  };

  const handleEnrollCourse = async (e) => {
    e.preventDefault();
    if (!courseStudent) return;
    const canonicalId =
      getCanonicalStudentId(courseStudent) ||
      courseStudent.student_id ||
      String(courseStudent.ID);
    const payload = {
      student_id: canonicalId,
      name: courseStudent.name,
      contact: courseStudent.contact || "",
      email: courseStudent.email || "",
      father_name: courseStudent.father_name || "",
      mother_name: courseStudent.mother_name || "",
      course: newCourseName,
      batchname: newBatchName,
      branchid: courseStudent.branchid || branches[0]?.ID || "",
      total_fee: newCourseFee,
      paid_amount: newPaidAmount,
      net_fee: newCourseFee,
      payment_mode: "Cash",
      admission_date: new Date().toISOString().slice(0, 10),
      register_date: new Date().toISOString().slice(0, 10),
      status: 1,
    };
    try {
      await crmAPI.createStudent(payload);
      showSuccess(`Student ${courseStudent.name} (ID: ${canonicalId}) enrolled in ${newCourseName} successfully!`);
    } catch (err) {
      console.error("Error enrolling course:", err);
      showError("Failed to enroll student in new course.");
    }
    fetchStudents();
    setCourseModalOpen(false);
  };

  const studentActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchStudents()}
        title="Refresh student directory"
      >
        <RotateCw size={14} className={loading ? "cv-spinning" : ""} style={{ color: "#2563eb" }} />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => navigate("/add-student")}
        title="Register and enroll a new student"
      >
        <UserPlus size={15} strokeWidth={2.5} />
        <span>Add Student</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={studentActions}>
      <div className="cv-modern-container students-page-container">
        {/* 4 KPI Summary Cards Grid with Vibrant Gradients & Micro-Badges */}
        <div className="cv-kpi-grid">
          {/* Card 1: TOTAL STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-blue ${
              selectedStatus === "" && !selectedCourse ? "cv-card-selected" : ""
            }`}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
            title="Click to view all students (clear status filter)"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL STUDENTS</span>
              <span className="cv-kpi-chip cv-chip-blue">
                <Users size={11} /> All Enrolled
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{totalCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: ACTIVE STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-green ${
              selectedStatus === "1" ? "cv-card-selected-green" : ""
            }`}
            onClick={() => handleCardFilterClick("active")}
            role="button"
            tabIndex={0}
            title="Click to filter active students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE STUDENTS</span>
              <span className="cv-kpi-chip cv-chip-green">
                <TrendingUp size={11} /> {pctActive}% Active
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{activeCount}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: INACTIVE STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-red ${
              selectedStatus === "0" ? "cv-card-selected-red" : ""
            }`}
            onClick={() => handleCardFilterClick("inactive")}
            role="button"
            tabIndex={0}
            title="Click to filter inactive students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE STUDENTS</span>
              <span className="cv-kpi-chip cv-chip-red">
                <AlertCircle size={11} /> {inactiveCount} Inactive
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: ENROLLED COURSES */}
          <div
            className="cv-kpi-card cv-card-purple"
            onClick={() => handleCardFilterClick("courses")}
            role="button"
            tabIndex={0}
            title="Click to reset course filter"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ENROLLED COURSES</span>
              <span className="cv-kpi-chip cv-chip-purple">
                <Sparkles size={11} /> {uniqueCoursesCount} Streams
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">{uniqueCoursesCount}</div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <GraduationCap size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Multi-Criteria Filter Card */}
        <div className="students-filter-card-modern">
          <div className="students-filter-grid-row1">
            <div className="students-filter-group">
              <label className="students-filter-label">
                <Calendar size={13} color="#2563eb" /> START DATE
              </label>
              <CustomDatePicker
                value={startDate}
                onChange={(val) => setStartDate(val)}
                placeholder="DD-MM-YYYY"
              />
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <Calendar size={13} color="#2563eb" /> END DATE
              </label>
              <CustomDatePicker
                value={endDate}
                onChange={(val) => setEndDate(val)}
                placeholder="DD-MM-YYYY"
              />
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <Building2 size={13} color="#7c3aed" /> BRANCH / CENTER
              </label>
              <Select
                options={branchOptions}
                value={
                  branchOptions.find((opt) => opt.value === String(selectedBranch)) ||
                  branchOptions[0]
                }
                onChange={(opt) => setSelectedBranch(opt ? opt.value : "")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <BookOpen size={13} color="#d97706" /> COURSE
              </label>
              <Select
                options={courseOptions}
                value={
                  courseOptions.find((opt) => opt.value === selectedCourse) ||
                  courseOptions[0]
                }
                onChange={(opt) => setSelectedCourse(opt ? opt.value : "")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <ToggleRight size={13} color="#059669" /> STUDENT STATUS
              </label>
              <Select
                options={statusOptions}
                value={
                  statusOptions.find((opt) => opt.value === selectedStatus) ||
                  statusOptions[0]
                }
                onChange={(opt) => setSelectedStatus(opt ? opt.value : "")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>
          </div>

          <div className="students-filter-grid-row2">
            <div className="students-filter-group">
              <label className="students-filter-label">
                <Search size={13} color="#2563eb" /> SEARCH KEYWORD
              </label>
              <div className="students-search-wrap">
                <Search size={16} className="students-search-icon" />
                <input
                  type="text"
                  className="students-filter-control students-search-input"
                  placeholder="Search by student name, contact mobile, login ID, course, batch..."
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                />
                {searchKeyword && (
                  <button
                    type="button"
                    className="students-search-clear"
                    onClick={() => {
                      setSearchKeyword("");
                      fetchStudents();
                    }}
                    title="Clear search keyword"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="students-filter-btn-group">
              <button
                type="button"
                className="cv-btn-primary"
                onClick={handleSearch}
                style={{ height: "38px" }}
              >
                <Search size={14} /> Search Records
              </button>
              <button
                type="button"
                className="cv-btn-secondary"
                onClick={handleReset}
                style={{ height: "38px" }}
              >
                <RotateCcw size={14} /> Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Action Bar (Visible when rows are selected) */}
        {selectedIds.length > 0 && (
          <div className="cv-bulk-banner" style={{ marginBottom: "16px" }}>
            <div className="cv-bulk-info">
              <span className="cv-bulk-pill">{selectedIds.length}</span>
              <span>Student(s) selected</span>
            </div>
            <div className="cv-bulk-buttons">
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-active"
                onClick={() => handleBulkAction("ON")}
              >
                <CheckCircle2 size={14} /> Set Active
              </button>
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-inactive"
                onClick={() => handleBulkAction("OFF")}
              >
                <XCircle size={14} /> Set Inactive
              </button>
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-delete"
                onClick={() => handleBulkAction("Delete")}
              >
                <Trash2 size={14} /> Delete Selected
              </button>
              <button
                type="button"
                className="cv-btn-bulk-clear"
                onClick={() => setSelectedIds([])}
              >
                Deselect All
              </button>
            </div>
          </div>
        )}

        {/* Main Table Card with Rich Colored Column Headers & Row Badges */}
        <div className="cv-table-card">
          <div className="cv-table-responsive">
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th className="cv-th-select">
                    <input
                      type="checkbox"
                      className="cv-checkbox"
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      aria-label="Select all students on current page"
                      title="Select all on this page"
                    />
                  </th>
                  <th style={{ width: "55px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      <Hash size={13} className="cv-th-icon cv-icon-slate" />
                      SN
                    </span>
                  </th>
                  <th style={{ width: "100px" }}>
                    <span className="cv-th-content">
                      <CheckCircle2 size={13} className="cv-th-icon cv-icon-teal" />
                      STATUS
                    </span>
                  </th>
                  <th style={{ width: "125px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      <Key size={13} className="cv-th-icon cv-icon-blue" />
                      LOGIN ID
                    </span>
                  </th>
                  <th>
                    <span className="cv-th-content">
                      <Users size={13} className="cv-th-icon cv-icon-indigo" />
                      STUDENT INFO
                    </span>
                  </th>
                  <th style={{ width: "230px" }}>
                    <span className="cv-th-content">
                      <GraduationCap size={13} className="cv-th-icon cv-icon-purple" />
                      COURSE &amp; BATCH
                    </span>
                  </th>
                  <th style={{ width: "130px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      <Phone size={13} className="cv-th-icon cv-icon-green" />
                      MOBILE
                    </span>
                  </th>
                  <th style={{ width: "125px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      <Calendar size={13} className="cv-th-icon cv-icon-amber" />
                      CREATED ON
                    </span>
                  </th>
                  <th style={{ width: "185px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      <Sparkles size={13} className="cv-th-icon cv-icon-rose" />
                      ACTIONS
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="cv-loading-cell">
                      <div className="cv-skeleton-loader">
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <Users size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Students Found</h4>
                        <p>Try adjusting your search keywords, dates, center, course, or status filters.</p>
                        {(searchKeyword || selectedStatus || selectedCourse || selectedBranch || startDate || endDate) && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleReset}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((row, idx) => {
                    const isSelected = selectedIds.includes(row.ID);
                    const counselorTag = row.counselor_id || "1";
                    const hasValidCategory = row.category && !row.category.toLowerCase().includes("website");
                    const sourceTag = hasValidCategory ? row.category.toUpperCase() : null;
                    const loginId = getCanonicalStudentId(row) || row.student_id || row.contact || "-";
                    const courseTitle = row.course || "";
                    const batchTitle = row.batchname || "";
                    const mobileNo = row.contact || "-";
                    const createdDate = formatDateDisplay(row.date || row.register_date || row.admission_date || row.createdon);
                    const isActive = row.status === 1 || row.status === "1" || row.status === undefined;
                    const snNumber = (currentPage - 1) * (pageSize === "all" ? 0 : pageSize) + idx + 1;
                    const avatarStyle = getAvatarStyle(row.name, row.ID || row.student_id);
                    const initials = getInitials(row.name);

                    return (
                      <tr
                        key={row.ID || idx}
                        className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                      >
                        {/* Checkbox */}
                        <td className="cv-td-select">
                          <input
                            type="checkbox"
                            className="cv-checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(row.ID)}
                            aria-label={`Select ${row.name}`}
                          />
                        </td>

                        {/* SN */}
                        <td className="center" style={{ fontWeight: 700, color: "#64748b", fontSize: "12px" }}>
                          #{snNumber}
                        </td>

                        {/* Status */}
                        <td>
                          {isActive ? (
                            <span className="cv-status-pill cv-status-pill-active" title="Active Student">
                              <span className="cv-status-dot-active" />
                              <span>Active</span>
                            </span>
                          ) : (
                            <span className="cv-status-pill cv-status-pill-inactive" title="Inactive Student">
                              <span className="cv-status-dot-inactive" />
                              <span>Inactive</span>
                            </span>
                          )}
                        </td>

                        {/* Login ID */}
                        <td className="center">
                          <span className="student-login-id-pill" title="Student Unique Login ID">
                            <Hash size={10} style={{ opacity: 0.7 }} />
                            {loginId}
                          </span>
                        </td>

                        {/* Student Info with Avatar */}
                        <td>
                          <div className="cv-student-info-wrap">
                            <div
                              className="cv-avatar-badge"
                              style={{
                                backgroundColor: avatarStyle.bg,
                                color: avatarStyle.color,
                                borderColor: avatarStyle.border,
                              }}
                              title={row.name}
                            >
                              {initials}
                            </div>
                            <div className="cv-student-details">
                              <div className="cv-student-name-row">
                                <span className="student-counselor-tag" title="Assigned Counselor ID">
                                  [{counselorTag}]
                                </span>
                                <span className="cv-student-name" title={row.name}>
                                  {row.name}
                                </span>
                                {sourceTag && (
                                  <span className="student-source-badge" title="Lead Source">
                                    {sourceTag}
                                  </span>
                                )}
                              </div>
                              {row.email && (
                                <div className="student-email-sub" title={row.email}>
                                  {row.email}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Course & Batch */}
                        <td>
                          {courseTitle ? (
                            <div className="student-course-wrap">
                              <div className="student-course-name">
                                <BookOpen size={12} className="student-course-icon" />
                                <span>{courseTitle}</span>
                              </div>
                              <div className="student-batch-meta">
                                <span className="student-batch-pill">
                                  <Users size={10} /> Batch: {batchTitle || "General"}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="student-no-course">
                              <AlertCircle size={11} /> No course selected
                            </span>
                          )}
                        </td>

                        {/* Mobile */}
                        <td className="center">
                          <span className="student-mobile-pill">
                            <Phone size={11} className="student-mobile-icon" />
                            {mobileNo}
                          </span>
                        </td>

                        {/* Created Date */}
                        <td className="center">
                          <span className="student-date-pill">
                            <Clock size={11} className="student-date-icon" />
                            {createdDate || "-"}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="center">
                          <div className="student-actions-cell">
                            <button
                              type="button"
                              className="btn-student-fee"
                              title="View Fee Ledger & Record Payment"
                              onClick={() => openFeeModal(row)}
                            >
                              <CreditCard size={12} />
                              <span>Fee</span>
                            </button>
                            <button
                              type="button"
                              className="btn-student-course"
                              title="Enroll student into another course"
                              onClick={() => openCourseModal(row)}
                            >
                              <PlusCircle size={12} />
                              <span>+ Course</span>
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

          {/* Universal Table Pagination Footer */}
          {!loading && filteredStudents.length > 0 && (
            <div className="cv-table-footer">
              <div className="cv-footer-left">
                <span>
                  Showing <b>{(currentPage - 1) * (pageSize === "all" ? filteredStudents.length : pageSize) + 1}</b> to{" "}
                  <b>{pageSize === "all" ? filteredStudents.length : Math.min(currentPage * pageSize, filteredStudents.length)}</b> of{" "}
                  <b>{filteredStudents.length}</b> students
                </span>
                <div className="cv-page-size-selector">
                  <span>Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      const val = e.target.value === "all" ? "all" : Number(e.target.value);
                      setPageSize(val);
                      setCurrentPage(1);
                    }}
                    className="cv-page-select"
                  >
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value="all">All</option>
                  </select>
                </div>
              </div>

              {pageSize !== "all" && totalPages > 1 && (
                <div className="cv-pagination-nav">
                  <button
                    type="button"
                    className="cv-page-btn"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    title="Previous page"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      return (
                        <React.Fragment key={p}>
                          {prev && p - prev > 1 && <span className="cv-page-ellipsis">...</span>}
                          <button
                            type="button"
                            className={`cv-page-btn ${currentPage === p ? "cv-page-btn-active" : ""}`}
                            onClick={() => setCurrentPage(p)}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  <button
                    type="button"
                    className="cv-page-btn"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    title="Next page"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal: Fee Details & Record Payment */}
        {feeModalOpen && feeStudent && (
          <div className="students-drawer-overlay" onClick={() => setFeeModalOpen(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header students-drawer-header-fee">
                <span className="students-drawer-title">
                  <CreditCard size={18} /> Fee Ledger - {feeStudent.name}
                </span>
                <button type="button" className="students-drawer-close" onClick={() => setFeeModalOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                {/* Fee Statistics Grid */}
                <div className="fee-stats-grid">
                  <div className="fee-stat-box fee-stat-box-blue">
                    <span className="fee-stat-label">Total Net Fee</span>
                    <span className="fee-stat-val">
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="fee-stat-box fee-stat-box-green">
                    <span className="fee-stat-label">Paid Revenue</span>
                    <span className="fee-stat-val" style={{ color: "#16a34a" }}>
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="fee-stat-box fee-stat-box-red">
                    <span className="fee-stat-label">Remaining Dues</span>
                    <span className="fee-stat-val" style={{ color: "#dc2626" }}>
                      ₹{Math.max(
                        0,
                        feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0) -
                          feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0)
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="drawer-section-card">
                  <div className="drawer-section-title">
                    <BookOpen size={13} /> Fee Breakdown per Course ({feeStudentCourses.length})
                  </div>
                  {feeStudentCourses.map((c, idx) => {
                    const cNet = Number(c.total_fee || 0);
                    const cPaid = Number(c.paid_amount || 0);
                    const cDue = Math.max(0, cNet - cPaid);
                    return (
                      <div
                        key={c.ID || idx}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "12px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: "13.5px" }}>
                            🎓 {c.course || "Course Record"}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "3px 9px",
                              borderRadius: "12px",
                              background: cDue === 0 ? "#dcfce7" : "#fee2e2",
                              color: cDue === 0 ? "#15803d" : "#b91c1c",
                            }}
                          >
                            {cDue === 0 ? "Paid In Full" : `Due: ₹${cDue.toLocaleString()}`}
                          </span>
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "5px" }}>
                          Batch: <b>{c.batchname || "General"}</b> | Net Fee: ₹{cNet.toLocaleString()} | Paid: ₹{cPaid.toLocaleString()}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ width: "100%", justifyContent: "center", marginTop: "10px" }}
                    onClick={() => {
                      const q = feeStudent.contact || feeStudent.student_id || feeStudent.name;
                      setFeeModalOpen(false);
                      navigate(`/received-fees?search=${encodeURIComponent(String(q))}`);
                    }}
                  >
                    <CreditCard size={14} style={{ color: "#2563eb" }} />
                    <span>Open Received Fees Collection Ledger</span>
                  </button>
                </div>

                <form onSubmit={handleRecordPayment}>
                  <div className="drawer-section-card">
                    <div className="drawer-section-title">
                      <CreditCard size={13} /> Collect / Add Fee Payment
                    </div>
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Payment Amount (₹) *</label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        placeholder="Enter amount to receive"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Payment Mode</label>
                      <Select
                        options={paymentModeOptions}
                        value={paymentModeOptions.find((opt) => opt.value === paymentModeInput) || paymentModeOptions[0]}
                        onChange={(opt) => setPaymentModeInput(opt ? opt.value : "Cash")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                    <button
                      type="submit"
                      className="cv-btn-primary"
                      style={{ width: "100%", justifyContent: "center", marginTop: "12px", height: "40px" }}
                    >
                      <CreditCard size={15} />
                      <span>Record Fee Receipt</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="students-drawer-footer">
                <button type="button" className="cv-btn-secondary" onClick={() => setFeeModalOpen(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: + Course Enrollment */}
        {courseModalOpen && courseStudent && (
          <div className="students-drawer-overlay" onClick={() => setCourseModalOpen(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header students-drawer-header-course">
                <span className="students-drawer-title">
                  <GraduationCap size={18} /> Enroll in New Course - {courseStudent.name}
                </span>
                <button type="button" className="students-drawer-close" onClick={() => setCourseModalOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                <div className="drawer-section-card">
                  <div className="drawer-section-title">
                    <BookOpen size={13} /> Already Taken Courses ({alreadyTakenCourses.length})
                  </div>
                  {alreadyTakenCourses.length === 0 ? (
                    <div style={{ fontSize: "12px", color: "#64748b" }}>No courses registered yet.</div>
                  ) : (
                    alreadyTakenCourses.map((c, idx) => (
                      <div
                        key={c.ID || idx}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          marginBottom: "8px",
                        }}
                      >
                        <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "13px" }}>
                          🎓 {c.course || "Course Record"}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", marginTop: "3px" }}>
                          Batch: <b>{c.batchname || "General"}</b> | Net Fee: ₹{Number(c.total_fee || 0).toLocaleString()} | Paid: ₹{Number(c.paid_amount || 0).toLocaleString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleEnrollCourse}>
                  <div className="drawer-section-card">
                    <div className="drawer-section-title">
                      <PlusCircle size={13} /> Take Admission in New Course
                    </div>

                    <div
                      style={{
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        padding: "12px 14px",
                        borderRadius: "8px",
                        marginBottom: "14px",
                        fontSize: "12px",
                        color: "#1e40af",
                      }}
                    >
                      <b>Student ID:</b>{" "}
                      <span style={{ fontWeight: 700, color: "#1d4ed8", marginLeft: "6px" }}>
                        {courseStudent.student_id || courseStudent.contact}
                      </span>
                      <div style={{ fontSize: "11px", color: "#3b82f6", marginTop: "3px" }}>
                        ✓ Existing Student ID is strictly reused.
                      </div>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Select New Course *</label>
                      <Select
                        options={[
                          { value: "", label: "Select New Course *" },
                          ...coursesList.map((c) => ({ value: c.name, label: c.name })),
                        ]}
                        value={
                          newCourseName
                            ? { value: newCourseName, label: newCourseName }
                            : { value: "", label: "Select New Course *" }
                        }
                        onChange={(opt) => {
                          const chosen = opt ? opt.value : "";
                          setNewCourseName(chosen);
                          const found = coursesList.find((c) => c.name === chosen);
                          if (found && found.fee) setNewCourseFee(String(found.fee));
                        }}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Batch Name</label>
                      <Select
                        options={[
                          { value: "", label: "Select Batch" },
                          ...batchesList.map((b) => ({ value: b.name, label: b.name })),
                        ]}
                        value={
                          newBatchName
                            ? { value: newBatchName, label: newBatchName }
                            : { value: "", label: "Select Batch" }
                        }
                        onChange={(opt) => setNewBatchName(opt ? opt.value : "")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Course Fee (₹)</label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        value={newCourseFee}
                        onChange={(e) => setNewCourseFee(e.target.value)}
                        required
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Initial Paid Amount (₹)</label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        value={newPaidAmount}
                        onChange={(e) => setNewPaidAmount(e.target.value)}
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="cv-btn-primary"
                      style={{ width: "100%", justifyContent: "center", marginTop: "12px", height: "40px" }}
                    >
                      <PlusCircle size={15} />
                      <span>Complete Enrollment in New Course</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="students-drawer-footer">
                <button type="button" className="cv-btn-secondary" onClick={() => setCourseModalOpen(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentsPage;
