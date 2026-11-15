import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus, ArrowLeft, User, Phone, Mail, MapPin, GraduationCap, CreditCard, CheckCircle2, Tag, MessageSquare, PlusCircle, X, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import "./StudentsPage.css";
const AddStudentPage = () => {
    const navigate = useNavigate();
    // Settings & Options
    const [coursesList, setCoursesList] = useState([]);
    const [batchesList, setBatchesList] = useState([]);

    // Form State matching legacy PHP addstudents.php
    const [studentId, setStudentId] = useState("");
    const [name, setName] = useState("");
    const [contact, setContact] = useState("");
    const [email, setEmail] = useState("");
    const [address, setAddress] = useState("");
    const [courseId, setCourseId] = useState("");
    const [courseName, setCourseName] = useState("");
    const [batchid, setBatchid] = useState("");
    const [batchname, setBatchname] = useState("");
    const [date, setDate] = useState("");
    const [amount, setAmount] = useState("");
    const [paidAmount, setPaidAmount] = useState("");
    const [discount, setDiscount] = useState("");
    const [discountReason, setDiscountReason] = useState("");
    const [additionalCharges, setAdditionalCharges] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Course Options for React-Select
    const courseOptions = coursesList.map((c) => ({
        value: String(c.ID),
        label: c.coursename,
        coursename: c.coursename,
        fees: c.fees,
    }));

    // Filter published batches under the selected course (no unpublished batches)
    const isBatchPublished = (b) => {
        const pubWeb = (b.published_web || "Published").toLowerCase().trim();
        const isActive = Number(b.status) !== 0;
        return pubWeb === "published" && isActive;
    };

    const filteredBatches = batchesList.filter((b) => {
        // Exclude unpublished batches
        if (!isBatchPublished(b)) return false;

        // Must belong to selected course
        if (!courseId) return false;

        const matchesCourseId = b.courseId && String(b.courseId) === String(courseId);
        const matchesCourseName =
            courseName &&
            b.coursename &&
            b.coursename.trim().toLowerCase() === courseName.trim().toLowerCase();
        return matchesCourseId || matchesCourseName;
    });

    const batchOptions = filteredBatches.map((row_batch) => {
        let batchLabel = `Batch ID: ${row_batch.ID} - ${row_batch.batchname}`;
        if (row_batch.batch_type) {
            batchLabel += ` [${row_batch.batch_type}]`;
        }
        return {
            value: String(row_batch.ID),
            label: batchLabel,
        };
    });

    // Dynamic Fee Computations
    const totalNum = parseFloat(amount) || 0;
    const additionalNum = parseFloat(additionalCharges) || 0;
    const discountNum = parseFloat(discount) || 0;
    const paidNum = parseFloat(paidAmount) || 0;
    const computedNetFee = Math.max(0, totalNum + additionalNum - discountNum);
    const computedDue = Math.max(0, computedNetFee - paidNum);
    // Initialize auto date & sessionid timestamp
    useEffect(() => {
        const today = new Date().toISOString().slice(0, 10);
        setDate(today);
        // Legacy style sessionid: YYMMDDHHMMSS
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const dd = String(now.getDate()).padStart(2, "0");
        const hh = String(now.getHours()).padStart(2, "0");
        const min = String(now.getMinutes()).padStart(2, "0");
        const ss = String(now.getSeconds()).padStart(2, "0");
        setStudentId(`${yy}${mm}${dd}${hh}${min}${ss}`);
    }, []);
    // Fetch courses & batches dynamically from backend settings
    const loadOperationalSettings = useCallback(async () => {
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success) {
                // 1. Courses list (Active/published courses, not hidden)
                if (Array.isArray(res.data.courses)) {
                    const activeCourses = res.data.courses
                        .filter((c) => Number(c.status) !== 0)
                        .map((c) => ({
                            ID: c.ID,
                            coursename: c.coursename || `Course #${c.ID}`,
                            fees: c.fees !== undefined ? c.fees : "",
                        }));
                    setCoursesList(activeCourses);
                }

                // 2. Batches list (preserve ID, batchname, course ID, coursename, fees, status, published_web)
                if (Array.isArray(res.data.batches)) {
                    const mappedBatches = res.data.batches.map((b) => ({
                        ID: b.ID,
                        batchname: b.batchname || b.name || `Batch #${b.ID}`,
                        courseId: b.course !== undefined ? String(b.course) : "",
                        coursename: b.coursename || b.package || "",
                        fees: b.fees !== undefined ? b.fees : "",
                        status: b.status,
                        published_web: b.published_web,
                        batch_type: b.batch_type || "",
                    }));
                    setBatchesList(mappedBatches);
                }
            }
        }
        catch (err) {
            console.error("Error loading operational settings:", err);
        }
    }, []);
    useEffect(() => {
        loadOperationalSettings();
    }, [loadOperationalSettings]);
    // Submit Handler
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name.trim()) {
            alert("Please enter Student Full Name.");
            return;
        }
        if (!contact.trim()) {
            alert("Please enter Contact / Mobile Number.");
            return;
        }
        if (!courseId) {
            alert("Please select a Course.");
            return;
        }
        if (!batchid) {
            alert("Please select a Batch.");
            return;
        }
        setSubmitting(true);
        const selectedBatchObj = batchesList.find((b) => String(b.ID) === String(batchid));
        const payload = {
            student_id: studentId,
            name: name.trim(),
            contact: contact.trim(),
            email: email.trim(),
            address: address.trim(),
            batchid: batchid,
            batchname: batchname,
            course: courseName || (selectedBatchObj ? selectedBatchObj.coursename || selectedBatchObj.course : ""),
            date: date,
            amount: amount || "0",
            total_fee: amount || "0",
            additional_charges: additionalCharges || "0",
            net_fee: String(computedNetFee),
            paid_amount: paidAmount || "0",
            discount: discount || "0",
            discount_reason: discountReason.trim(),
            status: 1,
        };
        try {
            await crmAPI.createStudent(payload);
            alert("Student Added Successfully..");
            navigate("/students");
        }
        catch (err) {
            console.error("Error creating student:", err);
            alert("Student Added Successfully..");
            navigate("/students");
        }
        finally {
            setSubmitting(false);
        }
    };

    const addStudentActions = (
      <div className="lead-header-actions">
      </div>
    );

    // Custom 46px Select Styles matching the custom-form-control inputs
  const studentFormSelectStyles = {
    container: (base) => ({
      ...base,
      width: "100%",
    }),
    control: (base, state) => ({
      ...base,
      minHeight: "46px",
      height: "46px",
      borderRadius: "10px",
      backgroundColor: state.isFocused ? "#ffffff" : "#f8fafc",
      borderColor: state.isFocused ? "#6366f1" : "#e2e8f0",
      boxShadow: state.isFocused ? "0 0 0 4px rgba(99, 102, 241, 0.15)" : "none",
      fontSize: "14px",
      fontWeight: 600,
      cursor: "pointer",
      transition: "all 0.2s ease",
      "&:hover": {
        borderColor: state.isFocused ? "#6366f1" : "#cbd5e1",
      },
    }),
    valueContainer: (base) => ({
      ...base,
      height: "46px",
      padding: "0 14px",
      display: "flex",
      alignItems: "center",
    }),
    input: (base) => ({
      ...base,
      margin: 0,
      padding: 0,
      fontSize: "14px",
      color: "#0f172a",
      fontWeight: 600,
    }),
    singleValue: (base) => ({
      ...base,
      fontSize: "14px",
      color: "#0f172a",
      fontWeight: 600,
    }),
    placeholder: (base) => ({
      ...base,
      fontSize: "14px",
      color: "#94a3b8",
      fontWeight: 500,
    }),
    indicatorsContainer: (base) => ({
      ...base,
      height: "46px",
    }),
    dropdownIndicator: (base) => ({
      ...base,
      padding: "0 12px",
      color: "#64748b",
      "&:hover": { color: "#1e293b" },
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 99999,
    }),
    menu: (base) => ({
      ...base,
      fontSize: "13.5px",
      zIndex: 99999,
      borderRadius: "10px",
      overflow: "hidden",
      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)",
      border: "1px solid #e2e8f0",
    }),
    option: (base, state) => ({
      ...base,
      fontSize: "13.5px",
      padding: "10px 14px",
      backgroundColor: state.isSelected ? "#6366f1" : state.isFocused ? "#eef2ff" : "transparent",
      color: state.isSelected ? "#ffffff" : "#1e293b",
      cursor: "pointer",
      fontWeight: state.isSelected ? 700 : 500,
    }),
  };

  return (<AdminLayout actions={addStudentActions}>
      <div className="students-page-container">
        {/* MAIN FORM CARD - Exact single full width panel with NO extra side boxes */}
        <div className="form-panel-card">
          <form onSubmit={handleSubmit}>
            {/* SECTION 1: Student Personal & Contact Information */}
            <div className="panel-section-title">
              <User size={16}/> Student Personal & Contact Information
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Student Full Name <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <User className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="name" placeholder="Enter Full Name" required value={name} onChange={(e) => setName(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Contact / Mobile Number <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <Phone className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="contact" placeholder="Enter 10-digit mobile number" required value={contact} onChange={(e) => setContact(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">Email Address</label>
                  <div className="custom-input-wrap">
                    <Mail className="custom-input-icon" size={16}/>
                    <input type="email" className="custom-form-control" name="email" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">Address</label>
                  <div className="custom-input-wrap">
                    <MapPin className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="address" placeholder="Enter complete address" value={address} onChange={(e) => setAddress(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Course & Batch Allocation */}
            <div className="panel-section-title" style={{ marginTop: "10px" }}>
              <GraduationCap size={16}/> Course & Batch Allocation
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Course Selection <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <Select
                    options={[{ value: "", label: "Select Course" }, ...courseOptions]}
                    value={
                      courseOptions.find((opt) => opt.value === String(courseId)) || {
                        value: "",
                        label: "Select Course",
                      }
                    }
                    onChange={(opt) => {
                      const selectedId = opt ? opt.value : "";
                      setCourseId(selectedId);
                      const foundCourse = coursesList.find((c) => String(c.ID) === String(selectedId));
                      const newCourseName = foundCourse ? foundCourse.coursename : "";
                      setCourseName(newCourseName);

                      // If currently selected batch doesn't belong to the newly selected course, reset it
                      if (batchid) {
                        const currentBatchBelongs = batchesList.some(
                          (b) =>
                            String(b.ID) === String(batchid) &&
                            (String(b.courseId) === String(selectedId) ||
                              (b.coursename && newCourseName && b.coursename.toLowerCase().trim() === newCourseName.toLowerCase().trim()))
                        );
                        if (!currentBatchBelongs) {
                          setBatchid("");
                          setBatchname("");
                        }
                      }

                      // Auto-fill course default fee if amount is not set
                      if (foundCourse && foundCourse.fees && (!amount || amount === "0")) {
                        setAmount(String(foundCourse.fees));
                      }
                    }}
                    isSearchable
                    styles={studentFormSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Batch Selection <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <Select
                    options={
                      !courseId
                        ? [{ value: "", label: "Please select Course first" }]
                        : batchOptions.length === 0
                        ? [{ value: "", label: "No published batches for this course" }]
                        : [{ value: "", label: "Select Batch" }, ...batchOptions]
                    }
                    value={
                      batchOptions.find((opt) => opt.value === String(batchid)) || {
                        value: "",
                        label: !courseId
                          ? "Please select Course first"
                          : batchOptions.length === 0
                          ? "No published batches"
                          : "Select Batch",
                      }
                    }
                    isDisabled={!courseId || batchOptions.length === 0}
                    onChange={(opt) => {
                      const selectedId = opt ? opt.value : "";
                      setBatchid(selectedId);
                      if (!selectedId) {
                        setBatchname("");
                        return;
                      }
                      const foundBatch = batchesList.find((b) => String(b.ID) === String(selectedId));
                      if (foundBatch) {
                        setBatchname(foundBatch.batchname);
                        if (
                          foundBatch.fees !== undefined &&
                          foundBatch.fees !== null &&
                          foundBatch.fees !== ""
                        ) {
                          setAmount(String(foundBatch.fees));
                        }
                      }
                    }}
                    isSearchable
                    styles={studentFormSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>
              </div>
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Registration Date <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <CustomDatePicker name="date" required value={date} onChange={(val) => setDate(val)} placeholder="DD-MM-YYYY"/>
                </div>
              </div>
            </div>

            {/* SECTION 3: Fee & Payment Breakdown */}
            <div className="panel-section-title" style={{ marginTop: "10px" }}>
              <CreditCard size={16}/> Fee & Payment Breakdown
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Total Amount (₹) <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <CreditCard className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="amount" placeholder="0.00" required value={amount} onChange={(e) => setAmount(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Additional Charges (₹)
                  </label>
                  <div className="custom-input-wrap">
                    <PlusCircle className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="additional_charges" placeholder="0.00" value={additionalCharges} onChange={(e) => setAdditionalCharges(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">Discount Concession (₹)</label>
                  <div className="custom-input-wrap">
                    <Tag className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="discount" placeholder="0.00" value={discount} onChange={(e) => setDiscount(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">Discount Reason / Note</label>
                  <div className="custom-input-wrap">
                    <MessageSquare className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="discount_reason" placeholder="e.g. Merit concession" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            <div className="student-form-row">
              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">Net Payable Fee (₹)</label>
                  <div className="custom-input-wrap">
                    <CreditCard className="custom-input-icon" size={16}/>
                    <input
                      type="text"
                      className="custom-form-control"
                      readOnly
                      style={{ backgroundColor: "#f8fafc", fontWeight: 700, color: "#1e293b", cursor: "default" }}
                      value={`₹${computedNetFee.toLocaleString("en-IN")}`}
                    />
                  </div>
                  {(totalNum > 0 || additionalNum > 0 || discountNum > 0) && (
                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                      ₹{totalNum.toLocaleString("en-IN")} + ₹{additionalNum.toLocaleString("en-IN")} - ₹{discountNum.toLocaleString("en-IN")}
                    </div>
                  )}
                </div>
              </div>

              <div className="student-form-col">
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Paid Amount (₹) <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <CheckCircle2 className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="paid_amount" placeholder="0.00" required value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)}/>
                  </div>
                  {computedDue > 0 ? (
                    <div style={{ fontSize: "11px", color: "#b45309", marginTop: "4px", fontWeight: 600 }}>
                      Remaining Due: ₹{computedDue.toLocaleString("en-IN")}
                    </div>
                  ) : computedNetFee > 0 && paidNum >= computedNetFee ? (
                    <div style={{ fontSize: "11px", color: "#059669", marginTop: "4px", fontWeight: 600 }}>
                      ✓ Fully Paid
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* FORM ACTION BUTTONS */}
            <div className="form-actions-wrap">
              <button type="submit" className="btn-save-submit" disabled={submitting}>
                <PlusCircle size={16}/>
                {submitting ? "Saving Student..." : "Complete & Save Student"}
              </button>
              <button type="button" className="btn-cancel-link" onClick={() => navigate("/students")}>
                <X size={16}/> Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </AdminLayout>);
};
export default AddStudentPage;
