import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { GraduationCap, PlusCircle, Search, Printer, Pencil, BookOpen, RefreshCw, ShieldCheck, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { filterSingleSelectStyles, standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./AdmissionsPage.css";
const formatDateClean = (dateStr) => {
    if (!dateStr)
        return "01/01/1970";
    try {
        if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
            const parts = dateStr.slice(0, 10).split("-");
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        if (/^\d{2}\/\d{2}\/\d{4}/.test(dateStr)) {
            return dateStr.slice(0, 10);
        }
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            const dd = String(d.getDate()).padStart(2, "0");
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
        }
    }
    catch {
        // fallback
    }
    return dateStr;
};
const AdmissionsPage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    // Query parameters: support ?student_id=... or ?newstudentid=... or ?search=...
    const studentIdParam = searchParams.get("student_id") || searchParams.get("newstudentid") || "";
    const initialSearchParam = searchParams.get("search") || studentIdParam;
    const initialActionParam = searchParams.get("action") || "";
    // Main list & loading
    const [admissions, setAdmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    // Filters state
    const [searchInput, setSearchInput] = useState(initialSearchParam);
    const debouncedSearchInput = useDebounce(searchInput, 400);
    const [activeSearch, setActiveSearch] = useState(initialSearchParam);
    const [selectedBranch, setSelectedBranch] = useState("");
    const [selectedAcademicYear, setSelectedAcademicYear] = useState("2025-26");
    const [selectedStatusFilter, setSelectedStatusFilter] = useState("All Admission");
    const [selectedTypeFilter, setSelectedTypeFilter] = useState("All type");
    const [selectedCourseFilter, setSelectedCourseFilter] = useState("");
    const [selectedBatchFilter, setSelectedBatchFilter] = useState("");
    const [selectedTestSlot, setSelectedTestSlot] = useState("All Test Slot");
    // Selection & bulk actions
    const [selectedIds, setSelectedIds] = useState([]);
    // Dynamic Metadata from MySQL Workbench
    const [dbCourses, setDbCourses] = useState([]);
    const [dbBatches, setDbBatches] = useState([]);
    const [dbBranches, setDbBranches] = useState([]);
    // React Select Filter Options
    const branchOptions = useMemo(() => [
        { value: "", label: "All branches" },
        ...dbBranches.map((b) => ({ value: b.branchname, label: b.branchname })),
    ], [dbBranches]);
    const academicYearOptions = [
        { value: "2025-26", label: "2025-26" },
        { value: "2024-25", label: "2024-25" },
        { value: "2026-27", label: "2026-27" },
    ];
    const statusFilterOptions = [
        { value: "All Admission", label: "All Admission" },
        { value: "Active", label: "Active" },
        { value: "Inactive", label: "Inactive" },
    ];
    const typeFilterOptions = [
        { value: "All type", label: "All type" },
        { value: "Regular", label: "Regular" },
        { value: "Crash Course", label: "Crash Course" },
        { value: "Online", label: "Online" },
    ];
    const courseFilterOptions = useMemo(() => [
        { value: "", label: "All Course's" },
        ...dbCourses.map((c) => ({ value: c.coursename, label: c.coursename })),
    ], [dbCourses]);
    const batchFilterOptions = useMemo(() => [
        { value: "", label: "All Batch's" },
        ...dbBatches.map((b) => ({ value: b.batchname, label: b.batchname })),
    ], [dbBatches]);
    const testSlotOptions = [
        { value: "All Test Slot", label: "All Test Slot" },
        { value: "Slot 1", label: "Slot 1 (10:00 AM)" },
        { value: "Slot 2", label: "Slot 2 (02:00 PM)" },
    ];
    const modalBranchOptions = useMemo(() => dbBranches.map((b) => ({ value: String(b.ID), label: b.branchname })), [dbBranches]);
    const modalCourseOptions = useMemo(() => [
        { value: "", label: "-- No Course Selected (Take Course Later) --" },
        ...dbCourses.map((c) => ({
            value: c.coursename,
            label: `${c.coursename}${c.fees ? ` (₹${Number(c.fees).toLocaleString()})` : ""}`,
        })),
    ], [dbCourses]);
    const modalBatchOptions = useMemo(() => [
        { value: "", label: "-- No Batch Assigned --" },
        ...dbBatches.map((b) => ({ value: b.batchname, label: b.batchname })),
        { value: "CUET BATCH A111", label: "CUET BATCH A111" },
        { value: "History Demo BATCH-104", label: "History Demo BATCH-104" },
        { value: "NIFT Regular 2025-26", label: "NIFT Regular 2025-26" },
    ], [dbBatches]);
    const modalPaymentModeOptions = [
        { value: "Cash", label: "Cash" },
        { value: "UPI / QR", label: "UPI / QR" },
        { value: "Net Banking", label: "Net Banking" },
        { value: "Credit / Debit Card", label: "Credit / Debit Card" },
        { value: "Cheque", label: "Cheque" },
    ];
    // Modal State for New Admission / Add Course
    const [showModal, setShowModal] = useState(false);
    const [editingAdmission, setEditingAdmission] = useState(null);
    // Form Fields
    const [formStudentId, setFormStudentId] = useState(studentIdParam);
    const [isExistingStudentId, setIsExistingStudentId] = useState(Boolean(studentIdParam));
    const [formName, setFormName] = useState("");
    const [formContact, setFormContact] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formFatherName, setFormFatherName] = useState("");
    const [formBranchId, setFormBranchId] = useState("3");
    const [formCourse, setFormCourse] = useState("");
    const [formBatch, setFormBatch] = useState("");
    const [, setFormAcademicYear] = useState("2025-26");
    const [formAdmissionDate, setFormAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
    const [formAdmissionType, setFormAdmissionType] = useState("Regular");
    const [formCourseFee, setFormCourseFee] = useState("0");
    const [formDiscount, setFormDiscount] = useState("0");
    const [formNetFee, setFormNetFee] = useState("0");
    const [formPaidAmount, setFormPaidAmount] = useState("0");
    const [formPaymentMode, setFormPaymentMode] = useState("Cash");
    const [formTransactionId, setFormTransactionId] = useState("");
    const [formCity, setFormCity] = useState("Delhi");
    // 1. Fetch dynamic settings (courses, fees, batches, branches) from database
    useEffect(() => {
        const fetchMetadata = async () => {
            try {
                const res = await crmAPI.getOperationalSettings();
                if (res.data?.success) {
                    if (Array.isArray(res.data.courses))
                        setDbCourses(res.data.courses);
                    if (Array.isArray(res.data.batches))
                        setDbBatches(res.data.batches);
                    if (Array.isArray(res.data.branches))
                        setDbBranches(res.data.branches);
                }
            }
            catch (err) {
                console.error("Error fetching operational settings:", err);
            }
        };
        fetchMetadata();
    }, []);
    // 2. Fetch Admissions from MySQL
    const fetchAdmissions = useCallback(async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getAdmissions({
                search: activeSearch || undefined,
                course: selectedCourseFilter || undefined,
                student_id: studentIdParam || undefined,
                page,
                limit: pageSize,
            });
            if (res.data?.success) {
                setAdmissions(res.data.admissions || []);
                setTotal(res.data.total || 0);
            }
        }
        catch (err) {
            console.error("Failed to fetch admissions:", err);
        }
        finally {
            setLoading(false);
        }
    }, [activeSearch, selectedCourseFilter, studentIdParam, page, pageSize]);
    useEffect(() => {
        fetchAdmissions();
    }, [fetchAdmissions]);
    useEffect(() => {
        setActiveSearch(debouncedSearchInput.trim());
        setPage(1);
    }, [debouncedSearchInput]);
    // Open Add Modal automatically if action=add is passed
    useEffect(() => {
        if (initialActionParam === "add" && !showModal) {
            handleOpenAddModal();
        }
    }, [initialActionParam]);
    // Canonical Student ID Map: maps contact and name to the student's earliest student_id
    const canonicalStudentIdMap = useMemo(() => {
        const map = new Map();
        for (const a of admissions) {
            const c = a.contact && String(a.contact).trim();
            const n = a.name && String(a.name).trim().toLowerCase();
            const sid = a.student_id && String(a.student_id).trim();
            if (sid) {
                if (c && !map.has(c))
                    map.set(c, sid);
                if (n && !map.has(n))
                    map.set(n, sid);
            }
        }
        return map;
    }, [admissions]);
    // Handle Search Submission
    const handleApplySearch = (e) => {
        if (e)
            e.preventDefault();
        setActiveSearch(searchInput.trim());
        setPage(1);
    };
    const handleResetFilters = () => {
        setSearchInput("");
        setActiveSearch("");
        setSelectedBranch("");
        setSelectedCourseFilter("");
        setSelectedBatchFilter("");
        setSelectedStatusFilter("All Admission");
        setSelectedTypeFilter("All type");
        setSelectedTestSlot("All Test Slot");
        setSearchParams({});
        setPage(1);
    };
    // Selected student's summary if student_id is set
    // Selected student's summary if student_id or search is explicitly set
    const selectedStudentInfo = useMemo(() => {
        if (!studentIdParam && !activeSearch)
            return null;
        const match = admissions.find((a) => (studentIdParam && a.student_id === studentIdParam) ||
            (activeSearch &&
                (a.student_id === activeSearch ||
                    a.contact === activeSearch ||
                    a.name.toLowerCase() === activeSearch.toLowerCase())));
        return match || null;
    }, [admissions, studentIdParam, activeSearch]);
    // Courses already taken by the selected student (empty if adding new student)
    const studentCoursesList = useMemo(() => {
        if (!selectedStudentInfo)
            return [];
        return admissions.filter((a) => (selectedStudentInfo.student_id && a.student_id === selectedStudentInfo.student_id) ||
            (a.contact && selectedStudentInfo.contact && a.contact === selectedStudentInfo.contact));
    }, [admissions, selectedStudentInfo]);
    // Status counts
    const activeCount = useMemo(() => {
        return admissions.filter((a) => a.status === 1 || String(a.status) === "1" || a.status === "Active" || !a.status).length;
    }, [admissions]);
    const inactiveCount = useMemo(() => {
        return admissions.filter((a) => a.status === 0 || String(a.status) === "0" || a.status === "Inactive").length;
    }, [admissions]);
    const cancelledCount = 0;
    // Checkbox handlers
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(admissions.map((a) => a.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelectRow = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk actions
    const handleBulkAction = async (action) => {
        if (selectedIds.length === 0)
            return;
        if (action === "Delete") {
            const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} admission record(s)?`, {
                title: "Confirm Delete",
                confirmButtonText: "Yes, Delete",
                isDanger: true,
            });
            if (!confirmed)
                return;
        }
        else if (action === "ON") {
            const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} admission record(s) to Active?`, {
                title: "Confirm Activation",
                confirmButtonText: "Yes, Set Active",
                isDanger: false,
            });
            if (!confirmed)
                return;
        }
        else if (action === "OFF") {
            const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} admission record(s) to Inactive?`, {
                title: "Confirm Deactivation",
                confirmButtonText: "Yes, Set Inactive",
                isDanger: true,
            });
            if (!confirmed)
                return;
        }
        try {
            await crmAPI.bulkAdmissions(selectedIds, action);
            const actionLabel = action === "Delete"
                ? "deleted"
                : action === "ON"
                    ? "set to Active"
                    : "set to Inactive";
            showSuccess(`Selected admission record(s) ${actionLabel} successfully.`);
            setSelectedIds([]);
            fetchAdmissions();
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to execute bulk action.");
        }
    };
    // Open Add Modal / Enroll in New Course
    const handleOpenAddModal = (presetStudent) => {
        setEditingAdmission(null);
        if (presetStudent) {
            // Adding course to an existing student
            const existingId = presetStudent.student_id;
            setFormStudentId(existingId);
            setIsExistingStudentId(true);
            setFormName(presetStudent.name || "");
            setFormContact(presetStudent.contact || "");
            setFormEmail(presetStudent.email || "");
            setFormFatherName(presetStudent.father_name || "");
            setFormBranchId(String(presetStudent.branchid || "3"));
            setFormCity(presetStudent.city || "Delhi");
        }
        else {
            // BRAND NEW ADMISSION / STUDENT:
            // Clean form, auto-generate unique ID, DO NOT show existing student data
            const yy = String(new Date().getFullYear()).slice(-2);
            const mm = String(new Date().getMonth() + 1).padStart(2, "0");
            const dd = String(new Date().getDate()).padStart(2, "0");
            const randPart = String(Math.floor(100000 + Math.random() * 900000));
            setFormStudentId(`${yy}${mm}${dd}${randPart}`);
            setIsExistingStudentId(false);
            setFormName("");
            setFormContact("");
            setFormEmail("");
            setFormFatherName("");
            setFormBranchId(dbBranches[0]?.ID ? String(dbBranches[0].ID) : "3");
            setFormCity("Delhi");
        }
        setFormAcademicYear("2025-26");
        setFormAdmissionDate(new Date().toISOString().slice(0, 10));
        setFormAdmissionType("Regular");
        setFormPaymentMode("Cash");
        setFormTransactionId("");
        // Course is optional - student can take course later!
        setFormCourse("");
        setFormBatch("");
        setFormCourseFee("0");
        setFormDiscount("0");
        setFormNetFee("0");
        setFormPaidAmount("0");
        setShowModal(true);
    };
    // Open Edit Modal
    const handleOpenEditModal = (adm) => {
        setEditingAdmission(adm);
        setFormStudentId(adm.student_id || "");
        setIsExistingStudentId(true);
        setFormName(adm.name || "");
        setFormContact(adm.contact || "");
        setFormEmail(adm.email || "");
        setFormFatherName(adm.father_name || "");
        setFormBranchId(String(adm.branchid || "3"));
        setFormCourse(adm.course || "");
        setFormBatch(adm.batchname || "");
        setFormAcademicYear("2025-26");
        setFormAdmissionDate(adm.admission_date ? adm.admission_date.slice(0, 10) : new Date().toISOString().slice(0, 10));
        setFormAdmissionType(adm.admission_type || "Regular");
        setFormCourseFee(Number(adm.total_fee || 0));
        setFormDiscount(Number(adm.discount || 0));
        setFormNetFee(Number(adm.net_fee || adm.total_fee || 0));
        setFormPaidAmount(Number(adm.paid_amount || 0));
        setFormPaymentMode(adm.payment_mode || "Cash");
        setFormCity(adm.city || "Delhi");
        setShowModal(true);
    };
    // Typing mobile contact in add modal (do not overwrite new student with existing data)
    const handleContactChange = (val) => {
        setFormContact(val);
    };
    // ==================== DYNAMIC FEE LOADING ====================
    const handleCourseChange = (selectedCourseName) => {
        setFormCourse(selectedCourseName);
        if (!selectedCourseName) {
            setFormCourseFee("0");
            setFormNetFee("0");
            setFormBatch("");
            return;
        }
        // Find course in dynamic DB courses list
        const foundCourse = dbCourses.find((c) => c.coursename === selectedCourseName);
        const dynamicFee = foundCourse && foundCourse.fees !== undefined && foundCourse.fees !== null
            ? Number(foundCourse.fees)
            : 35000;
        setFormCourseFee(dynamicFee);
        // Recalculate Net Fee = Course Fee - Discount
        const disc = Number(formDiscount || 0);
        const calculatedNet = Math.max(0, dynamicFee - disc);
        setFormNetFee(calculatedNet);
        const matchingBatch = dbBatches.find((b) => b.course === selectedCourseName || b.batchname.toLowerCase().includes(selectedCourseName.toLowerCase()));
        if (matchingBatch) {
            setFormBatch(matchingBatch.batchname);
        }
    };
    // Recalculate discount & net fee
    const handleDiscountChange = (newDiscount) => {
        setFormDiscount(newDiscount);
        const fee = Number(formCourseFee || 0);
        const disc = Number(newDiscount || 0);
        setFormNetFee(Math.max(0, fee - disc));
    };
    // Save or Create Admission
    const handleSaveAdmission = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            alert("Please enter Candidate Name.");
            return;
        }
        const payload = {
            student_id: formStudentId.trim(),
            name: formName.trim(),
            contact: formContact.trim(),
            email: formEmail.trim(),
            father_name: formFatherName.trim(),
            course: formCourse.trim(), // Optional!
            batchname: formBatch.trim(),
            branchid: formBranchId,
            admission_date: formAdmissionDate,
            admission_type: formAdmissionType,
            total_fee: String(formCourseFee || "0"),
            discount: String(formDiscount || "0"),
            net_fee: String(formNetFee || "0"),
            paid_amount: String(formPaidAmount || "0"),
            payment_mode: formPaymentMode,
            transaction_id: formTransactionId,
            city: formCity,
            counselor_id: "1",
        };
        try {
            if (editingAdmission) {
                await crmAPI.updateAdmission(editingAdmission.ID, payload);
                alert("Admission record updated successfully!");
            }
            else {
                await crmAPI.createAdmission(payload);
                alert(`Success! Student ${formName} added successfully (Student ID: ${formStudentId}).${formCourse ? ` Enrolled in ${formCourse}.` : " Course can be chosen later."}`);
            }
            setShowModal(false);
            fetchAdmissions();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save admission record.");
        }
    };
    return (<AdminLayout>
      <div className="admission-container">
        {/* Header Gradient Card (Matching Screenshot) */}
        <div className="admission-header-card">
          <div className="admission-header-left">
            <div className="admission-header-icon">
              <GraduationCap size={24} color="#ffffff"/>
            </div>
            <div>
              <h1 className="admission-header-title">General Admission</h1>
              <p className="admission-header-subtitle">
                Fast, dynamic student enrollment and fee calculation management
              </p>
            </div>
          </div>
          <button type="button" className="btn-header-new-admission" onClick={() => handleOpenAddModal()}>
            <PlusCircle size={15}/> New Admission
          </button>
        </div>

        {/* Selected Student Information Banner (When Filtering for a Specific Student) */}
        {selectedStudentInfo && (<div className="student-selected-banner">
            <div className="student-selected-details">
              <div className="student-selected-avatar">
                {selectedStudentInfo.name ? selectedStudentInfo.name.charAt(0).toUpperCase() : "S"}
              </div>
              <div>
                <div className="student-selected-name">
                  {selectedStudentInfo.name}{" "}
                  <span className="badge-new-tag">Existing Student</span>
                </div>
                <div className="student-selected-id">
                  Student ID: <b style={{ color: "#2563eb" }}>{selectedStudentInfo.student_id}</b> | Contact: <b>{selectedStudentInfo.contact || "N/A"}</b>
                </div>
              </div>
              <div className="student-stat-pill">
                Enrolled Courses: <b>{studentCoursesList.length}</b>
              </div>
              <div className="student-stat-pill">
                Total Fees:{" "}
                <b>
                  ₹
                  {studentCoursesList
                .reduce((sum, c) => sum + Number(c.total_fee || c.net_fee || 0), 0)
                .toLocaleString()}
                </b>
              </div>
              <div className="student-stat-pill" style={{ color: "#16a34a" }}>
                Total Paid:{" "}
                <b>
                  ₹
                  {studentCoursesList
                .reduce((sum, c) => sum + Number(c.paid_amount || 0), 0)
                .toLocaleString()}
                </b>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" className="btn-add-admission-action" onClick={() => handleOpenAddModal(selectedStudentInfo)} title="Enroll this student in another course with same Student ID">
                <PlusCircle size={13}/> + Add Another Course
              </button>
              <button type="button" className="btn-clear-student-filter" onClick={handleResetFilters}>
                ✕ View All Students
              </button>
            </div>
          </div>)}

        {/* Actions Row: + ADD NEW ADMISSION & Search Bar */}
        <div className="admission-actions-row">
          <button type="button" className="btn-add-admission-action" onClick={() => handleOpenAddModal()}>
            <PlusCircle size={14}/> + ADD NEW ADMISSION
          </button>

          <form onSubmit={handleApplySearch} className="admission-search-wrap">
            <input type="text" placeholder="Student name.." value={searchInput} onChange={(e) => setSearchInput(e.target.value)}/>
            <Search size={15} className="admission-search-icon" onClick={() => handleApplySearch()} style={{ cursor: "pointer" }}/>
          </form>
        </div>

        {/* 3 Status Badges Matching Screenshot */}
        <div className="admission-status-row">
          <div className="status-badge-card active-bg">
            <span>All Active Admission : {activeCount}</span>
          </div>
          <div className="status-badge-card inactive-bg">
            <span>All Inactive Admission : {inactiveCount}</span>
          </div>
          <div className="status-badge-card cancelled-bg">
            <span>All Cancelled Admission : {cancelledCount}</span>
          </div>
        </div>

        {/* Filters Controls Box (Grey bordered matching Screenshot) */}
        <div className="admission-filters-bar">
          {/* Branch */}
          <div style={{ minWidth: "140px", flex: "1 1 140px" }}>
            <Select options={branchOptions} value={branchOptions.find((opt) => opt.value === selectedBranch) || branchOptions[0]} onChange={(opt) => setSelectedBranch(opt ? opt.value : "")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Academic Year */}
          <div style={{ minWidth: "120px", flex: "1 1 120px" }}>
            <Select options={academicYearOptions} value={academicYearOptions.find((opt) => opt.value === selectedAcademicYear) || academicYearOptions[0]} onChange={(opt) => setSelectedAcademicYear(opt ? opt.value : "2025-26")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Admission Status */}
          <div style={{ minWidth: "135px", flex: "1 1 135px" }}>
            <Select options={statusFilterOptions} value={statusFilterOptions.find((opt) => opt.value === selectedStatusFilter) || statusFilterOptions[0]} onChange={(opt) => setSelectedStatusFilter(opt ? opt.value : "All Admission")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Admission Type */}
          <div style={{ minWidth: "120px", flex: "1 1 120px" }}>
            <Select options={typeFilterOptions} value={typeFilterOptions.find((opt) => opt.value === selectedTypeFilter) || typeFilterOptions[0]} onChange={(opt) => setSelectedTypeFilter(opt ? opt.value : "All type")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Course */}
          <div style={{ minWidth: "140px", flex: "1 1 140px" }}>
            <Select options={courseFilterOptions} value={courseFilterOptions.find((opt) => opt.value === selectedCourseFilter) || courseFilterOptions[0]} onChange={(opt) => setSelectedCourseFilter(opt ? opt.value : "")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Batch */}
          <div style={{ minWidth: "140px", flex: "1 1 140px" }}>
            <Select options={batchFilterOptions} value={batchFilterOptions.find((opt) => opt.value === selectedBatchFilter) || batchFilterOptions[0]} onChange={(opt) => setSelectedBatchFilter(opt ? opt.value : "")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Test Slot */}
          <div style={{ minWidth: "135px", flex: "1 1 135px" }}>
            <Select options={testSlotOptions} value={testSlotOptions.find((opt) => opt.value === selectedTestSlot) || testSlotOptions[0]} onChange={(opt) => setSelectedTestSlot(opt ? opt.value : "All Test Slot")} isSearchable styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          {/* Search Button */}
          <button type="button" className="btn-filter-search-submit" onClick={() => handleApplySearch()}>
            <Search size={13}/> Search
          </button>

          {(activeSearch || selectedCourseFilter || selectedBranch) && (<button type="button" className="btn-filter-reset-inline" onClick={handleResetFilters}>
              Reset
            </button>)}
        </div>

        {/* Record Count & Bulk Options Bar (Appears when checkboxes are selected) */}
        <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
        }}>
          <div style={{ fontWeight: "bold", fontSize: "14px", color: "#334155" }}>
            Record = {total}
          </div>

          {selectedIds.length > 0 && (<div style={{ display: "flex", gap: "8px" }}>
              <button type="button" className="btn-bulk-delete" onClick={() => handleBulkAction("Delete")}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="btn-bulk-active" onClick={() => handleBulkAction("ON")}>
                <span className="dot-green"></span> Active
              </button>
              <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkAction("OFF")}>
                <span className="dot-red"></span> Inactive
              </button>
            </div>)}
        </div>

        {/* Table Structure (Exact matching screenshot) */}
        <div className="admission-table-card">
          {loading ? (<div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
              <RefreshCw size={24} className="spin-icon" style={{ marginBottom: "8px" }}/>
              <div>Loading general admissions from MySQL database...</div>
            </div>) : admissions.length === 0 ? (<div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
              No admissions found matching criteria.
            </div>) : (<table className="exact-admission-table">
              <thead>
                <tr>
                  <th style={{ width: "45px", textAlign: "center" }}>SN</th>
                  <th style={{ width: "35px", textAlign: "center" }}>
                    <input type="checkbox" checked={admissions.length > 0 && selectedIds.length === admissions.length} onChange={toggleSelectAll} style={{ cursor: "pointer" }}/>
                  </th>
                  <th style={{ width: "100px", textAlign: "left" }}>Status</th>
                  <th style={{ width: "40px", textAlign: "center" }}>#</th>
                  <th>Student &amp; Admission Details</th>
                  <th style={{ width: "140px", textAlign: "right" }}>Total Fee</th>
                  <th style={{ width: "95px", textAlign: "center" }}>AY</th>
                  <th style={{ width: "110px", textAlign: "center" }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((row, idx) => {
                const sn = total - pageSize * (page - 1) - idx;
                const isActive = row.status === 1 || String(row.status) === "1" || row.status === "Active" || !row.status;
                const counselorId = row.counselor_id || "1";
                const branchId = row.branchid || "5";
                const displayDate = formatDateClean(row.admission_date || row.date || row.createdon);
                // Canonical Student ID
                const contactKey = row.contact ? String(row.contact).trim() : "";
                const nameKey = row.name ? String(row.name).trim().toLowerCase() : "";
                const canonicalId = row.student_id || canonicalStudentIdMap.get(contactKey) || canonicalStudentIdMap.get(nameKey) || "260923164654";
                return (<tr key={row.ID || idx}>
                      {/* SN */}
                      <td className="center" style={{ fontWeight: "bold" }}>
                        {sn > 0 ? sn : idx + 1}
                      </td>

                      {/* Checkbox */}
                      <td className="center">
                        <input type="checkbox" checked={selectedIds.includes(row.ID)} onChange={() => toggleSelectRow(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>

                      {/* Status */}
                      <td>
                        {isActive ? (<span style={{ color: "#00a65a", fontWeight: "600" }}>● Active</span>) : (<span style={{ color: "#dd4b39", fontWeight: "600" }}>● Inactive</span>)}
                      </td>

                      {/* # Printer Icon */}
                      <td className="center">
                        <span title="Print Admission Slip / ID Card">
                          <Printer size={15} style={{ cursor: "pointer", color: "#334155" }} onClick={() => window.print()}/>
                        </span>
                      </td>

                      {/* Student & Admission Details */}
                      <td>
                        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px" }}>
                          <span style={{ color: "#64748b", fontWeight: "600" }}>
                            [{counselorId}]
                          </span>
                          <span style={{ fontWeight: "700", color: "#0f172a" }}>
                            {row.name}
                          </span>
                          <span className="badge-new-tag">New</span>
                          <span title="Edit Admission Details">
                            <Pencil size={12} style={{ cursor: "pointer", color: "#0284c7" }} onClick={() => handleOpenEditModal(row)}/>
                          </span>
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "3px" }}>
                          ({branchId}) <b>{row.course || "CUET"}</b> {row.batchname ? `- ${row.batchname}` : ""}
                          <span style={{ color: "#2563eb", marginLeft: "6px", fontWeight: "600" }}>
                            [ID: {canonicalId}]
                          </span>
                        </div>
                      </td>

                      {/* Total Fee & Fee button */}
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <span style={{ fontWeight: "700", color: "#1e293b" }}>
                          ₹{Number(row.total_fee || row.net_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                        <button type="button" className="btn-inline-fee" title="View Fee Ledger" onClick={() => {
                        const query = canonicalId || row.contact || row.name;
                        navigate(`/received-fees?search=${encodeURIComponent(String(query))}`);
                    }}>
                          Fee
                        </button>
                      </td>

                      {/* AY */}
                      <td className="center" style={{ color: "#334155" }}>
                        2025-26
                      </td>

                      {/* Date */}
                      <td className="center" style={{ color: "#475569" }}>
                        {displayDate}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>)}
        </div>

        {/* Modal: Enroll In New Course / Add Admission with DYNAMIC FEES & REUSING STUDENT ID */}
        {showModal && (<div className="adm-modal-overlay" onClick={() => setShowModal(false)}>
            <div className="adm-modal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <div className="adm-modal-title">
                  <GraduationCap size={18}/>
                  {editingAdmission
                ? `Edit Admission - ${formName}`
                : `General Admission - Enroll Student`}
                </div>
                <button type="button" className="adm-modal-close" onClick={() => setShowModal(false)}>
                  &times;
                </button>
              </div>

              <div className="adm-modal-body">
                {/* Notice that Existing Student ID is preserved */}
                {isExistingStudentId && (<div style={{
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: "6px",
                    padding: "10px 14px",
                    marginBottom: "14px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "12.5px",
                    color: "#1e40af",
                }}>
                    <ShieldCheck size={18} color="#2563eb"/>
                    <span>
                      Existing Student ID <b>{formStudentId}</b> will be preserved for this new course enrollment.
                    </span>
                  </div>)}

                {/* If existing student has prior courses, show them clearly */}
                {studentCoursesList.length > 0 && !editingAdmission && (<div style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "6px",
                    padding: "12px",
                    marginBottom: "16px",
                }}>
                    <div style={{
                    fontWeight: "700",
                    fontSize: "12px",
                    color: "#334155",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                }}>
                      <BookOpen size={14} color="#7c3aed"/>
                      Already Taken Courses ({studentCoursesList.length}):
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {studentCoursesList.map((c, i) => (<div key={c.ID || i} style={{
                        background: "#ffffff",
                        border: "1px solid #cbd5e1",
                        borderRadius: "4px",
                        padding: "6px 10px",
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                    }}>
                          <div>
                            <b>{c.course}</b> ({c.batchname || "CUET BATCH A111"})
                          </div>
                          <div style={{ color: "#64748b" }}>
                            Net Fee: ₹{Number(c.total_fee || c.net_fee || 0).toLocaleString()} | Paid:{" "}
                            <b style={{ color: "#16a34a" }}>
                              ₹{Number(c.paid_amount || 0).toLocaleString()}
                            </b>
                          </div>
                        </div>))}
                    </div>
                  </div>)}

                <form id="admForm" onSubmit={handleSaveAdmission}>
                  <div className="adm-form-grid">
                    {/* Student Name */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Student Name *</label>
                      <input type="text" className="adm-form-input" placeholder="e.g. Sam" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                    </div>

                    {/* Student / Login ID (Fixed for existing students) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">
                        Student / Login ID {isExistingStudentId ? "(Existing ID Reused)" : ""}
                      </label>
                      <input type="text" className="adm-form-input" placeholder="e.g. 260923164654" value={formStudentId} onChange={(e) => setFormStudentId(e.target.value)} readOnly={isExistingStudentId} style={{
                background: isExistingStudentId ? "#f1f5f9" : "#ffffff",
                fontWeight: isExistingStudentId ? "bold" : "normal",
                color: isExistingStudentId ? "#2563eb" : "#334155",
            }}/>
                    </div>

                    {/* Mobile Contact */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Contact / Mobile *</label>
                      <input type="text" className="adm-form-input" placeholder="10-digit mobile" value={formContact} onChange={(e) => handleContactChange(e.target.value)} required/>
                    </div>

                    {/* Email */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Email Address</label>
                      <input type="email" className="adm-form-input" placeholder="student@example.com" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                    </div>

                    {/* Father Name */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Father's Name</label>
                      <input type="text" className="adm-form-input" placeholder="Father's name" value={formFatherName} onChange={(e) => setFormFatherName(e.target.value)}/>
                    </div>

                    {/* Branch */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Branch / Center</label>
                      <Select options={modalBranchOptions} value={modalBranchOptions.find((opt) => opt.value === String(formBranchId)) || modalBranchOptions[0]} onChange={(opt) => setFormBranchId(opt ? opt.value : "3")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    {/* Course Selection (OPTIONAL) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">
                        Select Course (Optional - Can take course later)
                      </label>
                      <Select options={modalCourseOptions} value={modalCourseOptions.find((opt) => opt.value === formCourse) || modalCourseOptions[0]} onChange={(opt) => handleCourseChange(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    {/* Batch Name (OPTIONAL) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Batch Name (Optional)</label>
                      <Select options={modalBatchOptions} value={modalBatchOptions.find((opt) => opt.value === formBatch) || modalBatchOptions[0]} onChange={(opt) => setFormBatch(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    {/* Dynamic Course Fee (₹) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Course Fee (₹)</label>
                      <input type="number" className="adm-form-input" value={formCourseFee} onChange={(e) => {
                const val = e.target.value;
                setFormCourseFee(val);
                setFormNetFee(Math.max(0, Number(val || 0) - Number(formDiscount || 0)));
            }}/>
                    </div>

                    {/* Discount (₹) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Scholarship / Discount (₹)</label>
                      <input type="number" className="adm-form-input" value={formDiscount} onChange={(e) => handleDiscountChange(e.target.value)}/>
                    </div>

                    {/* Net Payable Fee (₹) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Net Course Fee (₹)</label>
                      <input type="number" className="adm-form-input" value={formNetFee} readOnly style={{ background: "#f8fafc", fontWeight: "bold" }}/>
                    </div>

                    {/* Initial Paid Amount (₹) */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Amount Paid Now (₹)</label>
                      <input type="number" className="adm-form-input" value={formPaidAmount} onChange={(e) => setFormPaidAmount(e.target.value)}/>
                    </div>

                    {/* Payment Mode */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Payment Mode</label>
                      <Select options={modalPaymentModeOptions} value={modalPaymentModeOptions.find((opt) => opt.value === formPaymentMode) || modalPaymentModeOptions[0]} onChange={(opt) => setFormPaymentMode(opt ? opt.value : "Cash")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    {/* Admission Date */}
                    <div className="adm-form-group">
                      <label className="adm-form-label">Admission Date</label>
                      <CustomDatePicker value={formAdmissionDate} onChange={(val) => setFormAdmissionDate(val)} placeholder="DD-MM-YYYY"/>
                    </div>
                  </div>

                  {/* Summary Calculator Card */}
                  <div className="fee-calc-box">
                    <div className="fee-calc-item">
                      <label>Dynamic Fee</label>
                      <span>₹{Number(formCourseFee || 0).toLocaleString()}</span>
                    </div>
                    <div className="fee-calc-item">
                      <label>Net Fee</label>
                      <span style={{ color: "#2563eb" }}>₹{Number(formNetFee || 0).toLocaleString()}</span>
                    </div>
                    <div className="fee-calc-item">
                      <label>Balance Due</label>
                      <span style={{ color: "#dc2626" }}>
                        ₹{Math.max(0, Number(formNetFee || 0) - Number(formPaidAmount || 0)).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </form>
              </div>

              <div className="adm-modal-footer">
                <button type="button" className="btn-filter-reset-inline" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" form="admForm" className="btn-add-admission-action">
                  {editingAdmission ? "Save Changes" : "Complete Admission"}
                </button>
              </div>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default AdmissionsPage;
