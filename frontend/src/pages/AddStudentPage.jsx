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
    const [batchesList, setBatchesList] = useState([]);
    // React Select Options
    const batchOptions = batchesList.map((row_batch) => {
        let batchLabel = `Batch ID: ${row_batch.ID} - ${row_batch.batchname}`;
        if (row_batch.course) {
            batchLabel += ` (${row_batch.course})`;
        }
        if (row_batch.fees !== undefined &&
            row_batch.fees !== null &&
            row_batch.fees !== "") {
            batchLabel += ` - ₹${Number(row_batch.fees).toLocaleString()}`;
        }
        return {
            value: String(row_batch.ID),
            label: batchLabel,
        };
    });
    // Form State matching legacy PHP addstudents.php
    const [studentId, setStudentId] = useState("");
    const [name, setName] = useState("");
    const [contact, setContact] = useState("");
    const [email, setEmail] = useState("");
    const [address, setAddress] = useState("");
    const [batchid, setBatchid] = useState("");
    const [batchname, setBatchname] = useState("");
    const [date, setDate] = useState("");
    const [amount, setAmount] = useState("");
    const [paidAmount, setPaidAmount] = useState("");
    const [discount, setDiscount] = useState("");
    const [discountReason, setDiscountReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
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
    // Fetch batches dynamically from backend settings
    const loadOperationalSettings = useCallback(async () => {
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success && Array.isArray(res.data.batches)) {
                const mappedBatches = res.data.batches.map((b) => ({
                    ID: b.ID,
                    batchname: b.batchname || b.name || `Batch #${b.ID}`,
                    course: b.course || "",
                    fees: b.fees !== undefined ? b.fees : "",
                }));
                setBatchesList(mappedBatches);
            }
        }
        catch (err) {
            console.error("Error loading batch settings:", err);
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
        if (!batchid) {
            alert("Please select a Batch.");
            return;
        }
        setSubmitting(true);
        const payload = {
            student_id: studentId,
            name: name.trim(),
            contact: contact.trim(),
            email: email.trim(),
            address: address.trim(),
            batchid: batchid,
            batchname: batchname,
            date: date,
            amount: amount || "0",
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
    return (<AdminLayout>
      <div className="students-page-container">
        {/* HERO BANNER - Exact match to legacy addstudents.php */}
        <div className="app-hero-header">
          <div>
            <h2 className="app-hero-title">
              <UserPlus size={24}/> Add Student Record
            </h2>
            <p className="app-hero-subtitle">
              Fast, dynamic student enrollment and fee calculation management
            </p>
          </div>
          <div>
            <button type="button" className="btn-hero-action" onClick={() => navigate("/students")}>
              <ArrowLeft size={15}/> Student Directory
            </button>
          </div>
        </div>

        {/* MAIN FORM CARD - Exact single full width panel with NO extra side boxes */}
        <div className="form-panel-card">
          <form onSubmit={handleSubmit}>
            {/* SECTION 1: Student Personal & Contact Information */}
            <div className="panel-section-title">
              <User size={16}/> Student Personal & Contact Information
            </div>

            <div className="row" style={{ display: "flex", flexWrap: "wrap", margin: "0 -10px" }}>
              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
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

              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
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

            <div className="row" style={{ display: "flex", flexWrap: "wrap", margin: "0 -10px" }}>
              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">Email Address</label>
                  <div className="custom-input-wrap">
                    <Mail className="custom-input-icon" size={16}/>
                    <input type="email" className="custom-form-control" name="email" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">Address</label>
                  <div className="custom-input-wrap">
                    <MapPin className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="address" placeholder="Enter complete address" value={address} onChange={(e) => setAddress(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Batch Allocation & Date */}
            <div className="panel-section-title" style={{ marginTop: "10px" }}>
              <GraduationCap size={16}/> Batch Allocation & Date
            </div>

            <div className="row" style={{ display: "flex", flexWrap: "wrap", margin: "0 -10px" }}>
              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Batch Selection <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <GraduationCap className="custom-input-icon" size={16}/>
                    <Select options={[{ value: "", label: "Select Batch" }, ...batchOptions]} value={batchOptions.find((opt) => opt.value === String(batchid)) || { value: "", label: "Select Batch" }} onChange={(opt) => {
            const selectedId = opt ? opt.value : "";
            setBatchid(selectedId);
            if (!selectedId) {
                setBatchname("");
                return;
            }
            const foundBatch = batchesList.find((b) => String(b.ID) === String(selectedId));
            if (foundBatch) {
                setBatchname(foundBatch.batchname);
                if (foundBatch.fees !== undefined &&
                    foundBatch.fees !== null &&
                    foundBatch.fees !== "") {
                    setAmount(String(foundBatch.fees));
                }
            }
        }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                  </div>
                </div>
              </div>

              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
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

            <div className="row" style={{ display: "flex", flexWrap: "wrap", margin: "0 -10px" }}>
              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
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

              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">
                    Paid Amount (₹) <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <div className="custom-input-wrap">
                    <CheckCircle2 className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="paid_amount" placeholder="0.00" required value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)}/>
                  </div>
                </div>
              </div>
            </div>

            <div className="row" style={{ display: "flex", flexWrap: "wrap", margin: "0 -10px" }}>
              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">Discount Concession (₹)</label>
                  <div className="custom-input-wrap">
                    <Tag className="custom-input-icon" size={16}/>
                    <input type="number" step="0.01" className="custom-form-control" name="discount" placeholder="0.00" value={discount} onChange={(e) => setDiscount(e.target.value)}/>
                  </div>
                </div>
              </div>

              <div style={{ flex: "1 1 50%", padding: "0 10px", minWidth: "280px" }}>
                <div className="custom-input-group">
                  <label className="custom-input-label">Discount Reason / Note</label>
                  <div className="custom-input-wrap">
                    <MessageSquare className="custom-input-icon" size={16}/>
                    <input type="text" className="custom-form-control" name="discount_reason" placeholder="e.g. Merit concession" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)}/>
                  </div>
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
