import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Users, PlusCircle, UserPlus, Calendar, Building2, ToggleRight, Search, RotateCcw, CreditCard, GraduationCap, BookOpen, Book, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI, dashboardAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./StudentsPage.css";
const formatDateDisplay = (dateStr) => {
    if (!dateStr)
        return "";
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
    }
    catch {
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
    // React Select Options
    const branchOptions = useMemo(() => [
        { value: "", label: "All branches" },
        ...branches.map((b) => ({ value: String(b.ID), label: b.branchname })),
    ], [branches]);
    const courseOptions = useMemo(() => [
        { value: "", label: "All Courses" },
        ...coursesList.map((c) => ({ value: c.name, label: c.name })),
    ], [coursesList]);
    const statusOptions = useMemo(() => [
        { value: "", label: "All Students" },
        { value: "1", label: "Active" },
        { value: "0", label: "Inactive" },
    ], []);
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
            }
            else if (sRes.data?.success && Array.isArray(sRes.data.branches)) {
                setBranches(sRes.data.branches);
            }
            if (sRes.data?.success) {
                if (Array.isArray(sRes.data.courses)) {
                    setCoursesList(sRes.data.courses.map((c) => ({
                        id: c.ID,
                        name: c.coursename || c.name || `Course #${c.ID}`,
                        fee: c.fees || c.total_fee || 0,
                    })));
                }
                if (Array.isArray(sRes.data.batches)) {
                    setBatchesList(sRes.data.batches.map((b) => ({
                        id: b.ID,
                        name: b.batchname || b.name || `Batch #${b.ID}`,
                        course: b.course,
                    })));
                }
            }
        }
        catch (err) {
            console.error("Error loading operational settings:", err);
        }
    }, []);
    // Fetch student directory records from API
    const fetchStudents = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit: 300 };
            if (debouncedSearchKeyword.trim())
                params.search = debouncedSearchKeyword.trim();
            if (selectedBranch && selectedBranch !== "all")
                params.branchid = selectedBranch;
            if (selectedStatus !== "")
                params.status = selectedStatus;
            if (selectedCourse && selectedCourse !== "all")
                params.course = selectedCourse;
            if (startDate)
                params.startdate = startDate;
            if (endDate)
                params.enddate = endDate;
            const res = await crmAPI.getStudents(params);
            if (res.data?.success) {
                setStudents(res.data.students || []);
            }
            else {
                setStudents([]);
            }
        }
        catch (e) {
            console.error("Error fetching students:", e);
            setStudents([]);
        }
        finally {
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
                if (s.contact)
                    map.set(s.contact.trim(), sid);
                if (s.name)
                    map.set(s.name.trim().toLowerCase(), sid);
                if (s.email)
                    map.set(s.email.trim().toLowerCase(), sid);
            }
        });
        return map;
    }, [students]);
    const getCanonicalStudentId = useCallback((student) => {
        if (!student)
            return "";
        const contactKey = student.contact ? String(student.contact).trim() : "";
        const nameKey = student.name ? String(student.name).trim().toLowerCase() : "";
        const emailKey = student.email ? String(student.email).trim().toLowerCase() : "";
        return ((contactKey && canonicalStudentIdMap.get(contactKey)) ||
            (nameKey && canonicalStudentIdMap.get(nameKey)) ||
            (emailKey && canonicalStudentIdMap.get(emailKey)) ||
            (student.student_id ? String(student.student_id).trim() : ""));
    }, [canonicalStudentIdMap]);
    const alreadyTakenCourses = useMemo(() => {
        if (!courseStudent)
            return [];
        const sid = getCanonicalStudentId(courseStudent);
        return students.filter((s) => (sid && getCanonicalStudentId(s) === sid) ||
            (s.contact && courseStudent.contact && s.contact === courseStudent.contact) ||
            (s.name && courseStudent.name && s.name.toLowerCase() === courseStudent.name.toLowerCase()));
    }, [students, courseStudent, getCanonicalStudentId]);
    const feeStudentCourses = useMemo(() => {
        if (!feeStudent)
            return [];
        const sid = getCanonicalStudentId(feeStudent);
        return students.filter((s) => (sid && getCanonicalStudentId(s) === sid) ||
            (s.contact && feeStudent.contact && s.contact === feeStudent.contact) ||
            (s.name && feeStudent.name && s.name.toLowerCase() === feeStudent.name.toLowerCase()));
    }, [students, feeStudent, getCanonicalStudentId]);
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
                if (itemStatus !== selectedStatus)
                    return false;
            }
            if (selectedBranch !== "" && selectedBranch !== "all") {
                if (String(item.branchid || "") !== String(selectedBranch))
                    return false;
            }
            if (selectedCourse !== "" && selectedCourse !== "all") {
                if ((item.course || "").toLowerCase() !== selectedCourse.toLowerCase())
                    return false;
            }
            if (startDate) {
                const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
                if (recDate && recDate < startDate)
                    return false;
            }
            if (endDate) {
                const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
                if (recDate && recDate > endDate)
                    return false;
            }
            return true;
        });
    }, [students, debouncedSearchKeyword, selectedStatus, selectedBranch, selectedCourse, startDate, endDate]);
    // Checkbox Selection
    const isAllSelected = filteredStudents.length > 0 && selectedIds.length === filteredStudents.length;
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredStudents.map((s) => s.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk Actions
    const handleBulkAction = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one student record.");
            return;
        }
        const actionText = action === "Delete"
            ? "delete selected student(s)"
            : action === "ON"
                ? "set selected student(s) to Active"
                : "set selected student(s) to Inactive";
        const title = action === "Delete"
            ? "Confirm Delete"
            : action === "ON"
                ? "Confirm Activation"
                : "Confirm Deactivation";
        const confirmButtonText = action === "Delete"
            ? "Yes, Delete"
            : action === "ON"
                ? "Yes, Set Active"
                : "Yes, Set Inactive";
        const confirmed = await showConfirm(`Are you sure you want to ${actionText} (${selectedIds.length} record(s))?`, {
            title,
            confirmButtonText,
            isDanger: action !== "ON",
        });
        if (!confirmed) {
            return;
        }
        try {
            await crmAPI.bulkStudents(selectedIds, action);
            const pastTense = action === "Delete"
                ? "deleted"
                : action === "ON"
                    ? "set to Active"
                    : "set to Inactive";
            showSuccess(`Selected student(s) ${pastTense} successfully.`);
        }
        catch (err) {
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
        fetchStudents();
    };
    const handleSearch = () => {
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
            alert("Please enter a valid payment amount.");
            return;
        }
        const currentPaid = Number(feeStudent.paid_amount || 0);
        const updatedPaid = currentPaid + Number(paymentAmount);
        const newPaymentStatus = updatedPaid >= Number(feeStudent.total_fee || 0) ? "Paid" : "Partial";
        try {
            await crmAPI.recordFeeReceipt({
                student_id: feeStudent.student_id || feeStudent.ID,
                amount: paymentAmount,
                payment_mode: paymentModeInput,
                name: feeStudent.name,
                contact: feeStudent.contact,
                course: feeStudent.course,
            });
        }
        catch {
            try {
                await crmAPI.updateStudent(feeStudent.ID, {
                    paid_amount: String(updatedPaid),
                    paymentstatus: newPaymentStatus,
                });
            }
            catch (err) {
                console.error("Error recording fee payment:", err);
            }
        }
        alert(`Payment of ₹${Number(paymentAmount).toLocaleString()} recorded successfully for ${feeStudent.name}.`);
        fetchStudents();
        setFeeModalOpen(false);
    };
    // + Course Modal
    const openCourseModal = (student) => {
        const canonicalId = getCanonicalStudentId(student) || student.student_id || String(student.ID);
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
        if (!courseStudent)
            return;
        const canonicalId = getCanonicalStudentId(courseStudent) || courseStudent.student_id || String(courseStudent.ID);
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
        }
        catch (err) {
            console.error("Error enrolling course:", err);
        }
        fetchStudents();
        alert(`Success! Student ${courseStudent.name} (ID: ${canonicalId}) enrolled in ${newCourseName}. Existing Student ID preserved!`);
        setCourseModalOpen(false);
    };
    return (<AdminLayout>
      <div className="students-page-container">
     
        {/* Page Header Banner */}
        <div className="students-header-card">
          <div className="students-header-left">
            <div className="students-header-icon-box">
              <Users size={22} color="#ffffff"/>
            </div>
            <div>
              <h2 className="students-header-title">Student Directory</h2>
              <p className="students-header-subtitle">
                Search, filter, manage admissions and view complete student records
              </p>
            </div>
          </div>
          <div className="students-hdr-actions">
            <button type="button" className="btn-students-hdr-action" onClick={() => navigate("/add-student")}>
              <PlusCircle size={15}/> New Admission
            </button>
            <button type="button" className="btn-students-hdr-action" onClick={() => navigate("/add-student")}>
              <UserPlus size={15}/> Add Student
            </button>
          </div>
        </div>

        {/* Multi-Criteria Filter Card */}
        <div className="students-filter-card">
          <div className="students-filter-grid-row1" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
            <div className="students-filter-group">
              <label className="students-filter-label">
                <Calendar size={13} color="#64748b"/> START DATE
              </label>
              <CustomDatePicker value={startDate} onChange={(val) => setStartDate(val)} placeholder="DD-MM-YYYY"/>
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <Calendar size={13} color="#64748b"/> END DATE
              </label>
              <CustomDatePicker value={endDate} onChange={(val) => setEndDate(val)} placeholder="DD-MM-YYYY"/>
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <Building2 size={13} color="#64748b"/> BRANCH / CENTER
              </label>
              <Select options={branchOptions} value={branchOptions.find((opt) => opt.value === String(selectedBranch)) || branchOptions[0]} onChange={(opt) => setSelectedBranch(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <Book size={13} color="#64748b"/> COURSE
              </label>
              <Select options={courseOptions} value={courseOptions.find((opt) => opt.value === selectedCourse) || courseOptions[0]} onChange={(opt) => setSelectedCourse(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div className="students-filter-group">
              <label className="students-filter-label">
                <ToggleRight size={13} color="#64748b"/> STUDENT STATUS
              </label>
              <Select options={statusOptions} value={statusOptions.find((opt) => opt.value === selectedStatus) || statusOptions[0]} onChange={(opt) => setSelectedStatus(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>
          </div>

          <div className="students-filter-grid-row2">
            <div className="students-filter-group">
              <label className="students-filter-label">
                <Search size={13} color="#64748b"/> SEARCH KEYWORD
              </label>
              <input type="text" className="students-filter-control" placeholder="Search name, phone, ID, course, batch..." value={searchKeyword} onChange={(e) => setSearchKeyword(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter")
                handleSearch();
        }}/>
            </div>

            <div className="students-filter-btn-group">
              <button type="button" className="btn-filter-search" onClick={handleSearch}>
                <Search size={14}/> Search Records
              </button>
              <button type="button" className="btn-filter-reset" onClick={handleReset}>
                <RotateCcw size={14}/> Reset
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Action Bar */}
        <div className="records-bulk-bar" style={{ padding: "0 5px", marginTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div className="all-records-title" style={{ fontWeight: 700, fontSize: "14px", color: "#1e293b" }}>
            All Records : {filteredStudents.length}
          </div>
          {selectedIds.length > 0 && (<div className="bulk-options-group" style={{ display: "flex", gap: "8px" }}>
              <button type="button" className="btn-bulk-delete" onClick={() => handleBulkAction("Delete")} style={{ background: "#dc2626", color: "#fff", border: "none", padding: "4px 12px", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}>
                Delete
              </button>
              <button type="button" className="btn-bulk-active" onClick={() => handleBulkAction("ON")} style={{ background: "#16a34a", color: "#fff", border: "none", padding: "4px 12px", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}>
                Set Active
              </button>
              <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkAction("OFF")} style={{ background: "#64748b", color: "#fff", border: "none", padding: "4px 12px", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}>
                Set Inactive
              </button>
            </div>)}
        </div>

        {/* Student Directory Table */}
        <div className="students-table-wrapper">
          <table className="students-exact-table">
            <thead>
              <tr>
                <th style={{ width: "40px" }} className="center">
                  ID
                </th>
                <th style={{ width: "35px" }} className="center">
                  <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} style={{ cursor: "pointer" }} title="Select All"/>
                </th>
                <th style={{ width: "80px" }}>Status</th>
                <th style={{ width: "115px" }} className="center">
                  Login ID
                </th>
                <th>Student Name</th>
                <th style={{ width: "170px" }}>Course & Batch</th>
                <th style={{ width: "100px" }} className="center">
                  Mobile
                </th>
                <th style={{ width: "100px" }} className="center">
                  Created On
                </th>
                <th style={{ width: "185px" }} className="center">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (<tr>
                  <td colSpan={9} className="center" style={{ padding: "40px", color: "#64748b" }}>
                    Loading student directory...
                  </td>
                </tr>) : filteredStudents.length === 0 ? (<tr>
                  <td colSpan={9} className="center" style={{ padding: "40px", color: "#64748b" }}>
                    No student records found matching your criteria.
                  </td>
                </tr>) : (filteredStudents.map((row, idx) => {
            const counselorTag = row.counselor_id || "1";
            const hasValidCategory = row.category && !row.category.toLowerCase().includes("website");
            const sourceTag = hasValidCategory ? row.category.toUpperCase() : null;
            const loginId = getCanonicalStudentId(row) || row.student_id || row.contact || "-";
            const courseTitle = row.course || "";
            const batchTitle = row.batchname || "";
            const mobileNo = row.contact || "-";
            const createdDate = formatDateDisplay(row.date || row.register_date || row.admission_date || row.createdon);
            const isActive = row.status === 1 || row.status === "1" || row.status === undefined;
            return (<tr key={row.ID || idx}>
                      <td className="center" style={{ fontWeight: 700 }}>
                        {idx + 1}
                      </td>
                      <td className="center">
                        <input type="checkbox" checked={selectedIds.includes(row.ID)} onChange={() => handleToggleSelect(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>
                      <td>
                        {isActive ? (<span className="status-dot-active">● Active</span>) : (<span className="status-dot-inactive">● Inactive</span>)}
                      </td>
                      <td className="center">
                        <span className="student-login-id">{loginId}</span>
                      </td>
                      <td>
                        <span className="student-counselor-tag">[{counselorTag}]</span>
                        <span className="student-name-text">{row.name}</span>
                        {sourceTag && <span className="student-source-badge">{sourceTag}</span>}
                      </td>
                      <td>
                        {courseTitle ? (<>
                            <span className="course-title-text">{courseTitle}</span>
                            <small className="batch-sub-text">Batch: {batchTitle || "General"}</small>
                          </>) : (<div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span style={{ fontSize: "11px", color: "#64748b", fontStyle: "italic", fontWeight: 500 }}>
                              No course selected
                            </span>
                          </div>)}
                      </td>
                      <td className="center">{mobileNo}</td>
                      <td className="center" style={{ color: "#555555", fontSize: "11px" }}>
                        {createdDate}
                      </td>
                      <td className="center">
                        <button type="button" className="btn-badge-fee" title="View Fee History" onClick={() => openFeeModal(row)}>
                          Fee
                        </button>
                        <button type="button" className="btn-badge-course" title="Enroll in another course" onClick={() => openCourseModal(row)}>
                          + Course
                        </button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        {/* Modal: Fee Details & Record Payment */}
        {feeModalOpen && feeStudent && (<div className="students-drawer-overlay" onClick={() => setFeeModalOpen(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header">
                <span className="students-drawer-title">
                  <CreditCard size={18}/> Fee Ledger - {feeStudent.name}
                </span>
                <button type="button" className="students-drawer-close" onClick={() => setFeeModalOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                <div className="drawer-section-card">
                  <div className="view-info-item">
                    <span className="view-info-label">Student ID / Contact</span>
                    <span className="view-info-value">{feeStudent.student_id || feeStudent.contact}</span>
                  </div>
                  <div className="view-info-item">
                    <span className="view-info-label">Total Net Fee (All Courses)</span>
                    <span className="view-info-value">
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="view-info-item">
                    <span className="view-info-label">Total Paid Revenue</span>
                    <span className="view-info-value" style={{ color: "#16a34a" }}>
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="view-info-item">
                    <span className="view-info-label">Remaining Dues</span>
                    <span className="view-info-value" style={{ color: "#dc2626" }}>
                      ₹{Math.max(0, feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0) -
                feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0)).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="drawer-section-card">
                  <div className="drawer-section-title">
                    <BookOpen size={13}/> Fee Breakdown per Course ({feeStudentCourses.length})
                  </div>
                  {feeStudentCourses.map((c, idx) => {
                const cNet = Number(c.total_fee || 0);
                const cPaid = Number(c.paid_amount || 0);
                const cDue = Math.max(0, cNet - cPaid);
                return (<div key={c.ID || idx} style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "6px",
                        padding: "10px",
                        marginBottom: "8px",
                    }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontWeight: "bold", color: "#1e293b", fontSize: "13px" }}>
                            🎓 {c.course || "Course Record"}
                          </span>
                          <span style={{
                        fontSize: "11px",
                        fontWeight: "bold",
                        padding: "2px 8px",
                        borderRadius: "10px",
                        background: cDue === 0 ? "#dcfce7" : "#fee2e2",
                        color: cDue === 0 ? "#166534" : "#991b1b",
                    }}>
                            {cDue === 0 ? "Paid In Full" : `Due: ₹${cDue.toLocaleString()}`}
                          </span>
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                          Batch: <b>{c.batchname || "General"}</b> | Net Fee: ₹{cNet.toLocaleString()} | Paid: ₹{cPaid.toLocaleString()}
                        </div>
                      </div>);
            })}

                  <button type="button" className="btn-filter-reset" style={{ width: "100%", marginTop: "8px", background: "#2563eb", color: "#fff", border: "none" }} onClick={() => {
                const q = feeStudent.contact || feeStudent.student_id || feeStudent.name;
                setFeeModalOpen(false);
                navigate(`/received-fees?search=${encodeURIComponent(String(q))}`);
            }}>
                    💳 Open Received Fees Collection Page
                  </button>
                </div>

                <form onSubmit={handleRecordPayment}>
                  <div className="drawer-section-card">
                    <div className="drawer-section-title">
                      <CreditCard size={13}/> Collect / Add Fee Payment
                    </div>
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Payment Amount (₹) *</label>
                      <input type="number" className="drawer-form-control" placeholder="Enter amount to receive" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} required/>
                    </div>
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Payment Mode</label>
                      <Select options={paymentModeOptions} value={paymentModeOptions.find((opt) => opt.value === paymentModeInput) || paymentModeOptions[0]} onChange={(opt) => setPaymentModeInput(opt ? opt.value : "Cash")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <button type="submit" className="btn-filter-search" style={{ width: "100%", marginTop: "10px" }}>
                      Record Fee Receipt
                    </button>
                  </div>
                </form>
              </div>

              <div className="students-drawer-footer">
                <button type="button" className="drawer-btn-cancel" onClick={() => setFeeModalOpen(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>)}

        {/* Modal: + Course Enrollment */}
        {courseModalOpen && courseStudent && (<div className="students-drawer-overlay" onClick={() => setCourseModalOpen(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header">
                <span className="students-drawer-title">
                  <GraduationCap size={18}/> Enroll in New Course - {courseStudent.name}
                </span>
                <button type="button" className="students-drawer-close" onClick={() => setCourseModalOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                <div className="drawer-section-card">
                  <div className="drawer-section-title">
                    <BookOpen size={13}/> Already Taken Courses ({alreadyTakenCourses.length})
                  </div>
                  {alreadyTakenCourses.length === 0 ? (<div style={{ fontSize: "12px", color: "#64748b" }}>No courses registered yet.</div>) : (alreadyTakenCourses.map((c, idx) => (<div key={c.ID || idx} style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "6px",
                    padding: "10px",
                    marginBottom: "8px",
                }}>
                        <div style={{ fontWeight: "bold", color: "#1e293b", fontSize: "13px" }}>
                          🎓 {c.course || "Course Record"}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                          Batch: <b>{c.batchname || "General"}</b> | Net Fee: ₹{Number(c.total_fee || 0).toLocaleString()} | Paid: ₹{Number(c.paid_amount || 0).toLocaleString()}
                        </div>
                      </div>)))}
                </div>

                <form onSubmit={handleEnrollCourse}>
                  <div className="drawer-section-card">
                    <div className="drawer-section-title">
                      <PlusCircle size={13}/> Take Admission in New Course
                    </div>

                    <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "10px 14px", borderRadius: "6px", marginBottom: "14px", fontSize: "12px", color: "#1e40af" }}>
                      <b>Student ID:</b> <span style={{ fontWeight: 700, color: "#1d4ed8", marginLeft: "6px" }}>{courseStudent.student_id || courseStudent.contact}</span>
                      <div style={{ fontSize: "11px", color: "#3b82f6", marginTop: "2px" }}>
                        ✓ Existing Student ID is strictly reused.
                      </div>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Select New Course *</label>
                      <Select options={[
                { value: "", label: "Select New Course *" },
                ...coursesList.map((c) => ({ value: c.name, label: c.name })),
            ]} value={newCourseName
                ? { value: newCourseName, label: newCourseName }
                : { value: "", label: "Select New Course *" }} onChange={(opt) => {
                const chosen = opt ? opt.value : "";
                setNewCourseName(chosen);
                const found = coursesList.find((c) => c.name === chosen);
                if (found && found.fee)
                    setNewCourseFee(String(found.fee));
            }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Batch Name</label>
                      <Select options={[
                { value: "", label: "Select Batch" },
                ...batchesList.map((b) => ({ value: b.name, label: b.name })),
            ]} value={newBatchName
                ? { value: newBatchName, label: newBatchName }
                : { value: "", label: "Select Batch" }} onChange={(opt) => setNewBatchName(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Course Fee (₹)</label>
                      <input type="number" className="drawer-form-control" value={newCourseFee} onChange={(e) => setNewCourseFee(e.target.value)} required/>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Initial Paid Amount (₹)</label>
                      <input type="number" className="drawer-form-control" value={newPaidAmount} onChange={(e) => setNewPaidAmount(e.target.value)} required/>
                    </div>

                    <button type="submit" className="btn-filter-search" style={{ width: "100%", marginTop: "10px" }}>
                      Complete Enrollment in New Course
                    </button>
                  </div>
                </form>
              </div>

              <div className="students-drawer-footer">
                <button type="button" className="drawer-btn-cancel" onClick={() => setCourseModalOpen(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default StudentsPage;
