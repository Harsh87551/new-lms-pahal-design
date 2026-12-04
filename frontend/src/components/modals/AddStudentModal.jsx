import React, { useState, useEffect } from "react";
import {
  UserPlus,
  User,
  Phone,
  Mail,
  MapPin,
  Sparkles,
  X,
  Hash,
  Calendar,
  Users,
  Building2,
} from "lucide-react";
import Select from "react-select";
import { crmAPI, dashboardAPI } from "../../services/api";
import { showSuccess, showError, showWarning } from "../../utils/sweetalert";
import { standard38SelectStyles } from "../common/ReactSelectStyles";
import "../../pages/AdmissionsPage.css";

const GENDER_OPTIONS = [
  { value: "Female", label: "Female" },
  { value: "Male", label: "Male" },
  { value: "Other", label: "Other" },
];

const SESSION_OPTIONS = [
  { value: "2025-26", label: "2025-26" },
  { value: "2026-27", label: "2026-27" },
  { value: "2027-28", label: "2027-28" },
  { value: "2028-29", label: "2028-29" },
];

const ATTENDANCE_PREFIX = "PD6000";

const AddStudentModal = ({ isOpen, onClose, onStudentCreated }) => {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [attendanceId, setAttendanceId] = useState(ATTENDANCE_PREFIX);
  const [gender, setGender] = useState("Female");
  const [academicSession, setAcademicSession] = useState("2026-27");
  const [fatherName, setFatherName] = useState("");
  const [fatherContact, setFatherContact] = useState("");
  const [motherName, setMotherName] = useState("");
  const [motherContact, setMotherContact] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [address, setAddress] = useState("");
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    crmAPI
      .getNextAttendanceId()
      .then((res) => {
        if (active && res.data?.attendance_id) {
          setAttendanceId(res.data.attendance_id);
        }
      })
      .catch(() => {
        if (active) {
          setAttendanceId(
            `${ATTENDANCE_PREFIX}${String(Math.floor(100 + Math.random() * 900))}`
          );
        }
      });

    if (branches.length === 0) {
      dashboardAPI
        .getBranches()
        .then((res) => {
          if (active && res.data?.success && Array.isArray(res.data.branches)) {
            setBranches(res.data.branches);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAttendanceChange = (e) => {
    const val = e.target.value;
    if (!val.toUpperCase().startsWith(ATTENDANCE_PREFIX)) {
      const stripped = val.replace(/^PD6000/i, "");
      setAttendanceId(`${ATTENDANCE_PREFIX}${stripped}`);
    } else {
      setAttendanceId(val);
    }
  };

  const resetForm = () => {
    setName("");
    setContact("");
    setEmail("");
    setAttendanceId(ATTENDANCE_PREFIX);
    setGender("Female");
    setAcademicSession("2026-27");
    setFatherName("");
    setFatherContact("");
    setMotherName("");
    setMotherContact("");
    setAddress1("");
    setAddress2("");
    setAddress("");
    setBranchId("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showWarning("Please enter Student Name");
      return;
    }
    if (!contact.trim()) {
      showWarning("Please enter Phone / Mobile Number");
      return;
    }
    if (!email.trim()) {
      showWarning("Please enter Email Address (used as default login username)");
      return;
    }

    const combinedAddress =
      address.trim() ||
      [address1.trim(), address2.trim()].filter(Boolean).join(", ");

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        contact: contact.trim(),
        email: email.trim(),
        username: email.trim(),
        password: contact.trim(),
        attendance_id: attendanceId.trim() || ATTENDANCE_PREFIX,
        academic_session: academicSession,
        gender,
        father_name: fatherName.trim(),
        father_contact: fatherContact.trim(),
        mother_name: motherName.trim(),
        mother_contact: motherContact.trim(),
        address1: address1.trim(),
        address2: address2.trim(),
        address: combinedAddress,
        branchid: branchId || "",
        course: "0",
        batchname: "0",
        batchid: "0",
        total_fee: "0",
        net_fee: "0",
        paid_amount: "0",
        is_new_registration: true,
      };

      const res = await crmAPI.createStudent(payload);
      const generatedId =
        res.data?.student_id || res.data?.studentId || "Generated";

      showSuccess(
        `Student "${name.trim()}" registered successfully! Student ID: #${generatedId}, Attendance ID: ${res.data?.attendance_id || payload.attendance_id}. Default Student Panel login — Username: ${email.trim()}, Password: ${contact.trim()}`
      );

      resetForm();

      if (onStudentCreated) {
        onStudentCreated(
          {
            ID: res.data?.studentId,
            student_id: generatedId,
            attendance_id: res.data?.attendance_id || payload.attendance_id,
            academic_session: payload.academic_session,
            gender: payload.gender,
            name: payload.name,
            contact: payload.contact,
            email: payload.email,
            father_name: payload.father_name,
            father_contact: payload.father_contact,
            mother_name: payload.mother_name,
            mother_contact: payload.mother_contact,
            address1: payload.address1,
            address2: payload.address2,
            address: payload.address,
            branchid: res.data?.branchid || payload.branchid || "",
            branchname:
              res.data?.branchname ||
              branches.find((b) => String(b.ID) === String(payload.branchid))?.branchname ||
              "",
            course: "0",
            batchname: "0",
            batchid: "0",
            courses: [],
            batches: [],
            enrolledCourses: [],
          },
          generatedId
        );
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      console.error("Error registering student:", err);
      showError(err.response?.data?.message || "Failed to register student");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div
        className="adm-modal-card"
        style={{ maxWidth: "980px", width: "95%" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="adm-modal-header">
          <div className="adm-modal-header-left">
            <div className="adm-modal-icon-box">
              <UserPlus size={22} />
            </div>
            <div>
              <h3 className="adm-modal-title">Register New Student</h3>
              <p className="adm-modal-subtitle">
                Enter student, parent, and address details to generate Student ID &amp; Attendance ID
              </p>
            </div>
          </div>
          <button
            type="button"
            className="adm-modal-close-btn"
            onClick={onClose}
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Form */}
        <form className="adm-modal-form" onSubmit={handleSubmit}>
          <div
            className="adm-modal-body"
            style={{ padding: "18px 24px 14px 24px", maxHeight: "74vh", overflowY: "auto" }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "12px 16px",
              }}
            >
              {/* Row 1: Core Identity */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <User size={13} style={{ color: "#2563eb" }} />
                  Student Full Name <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  required
                  placeholder="Enter full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Phone size={13} style={{ color: "#2563eb" }} />
                  Phone / Mobile Number <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="tel"
                  className="adm-form-control"
                  required
                  placeholder="Enter 10-digit mobile number"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Mail size={13} style={{ color: "#2563eb" }} />
                  Email Address <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="email"
                  className="adm-form-control"
                  required
                  placeholder="student@example.com (login username)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {/* Row 2: Attendance ID, Gender, Academic Session */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Hash size={13} style={{ color: "#2563eb" }} />
                  Attendance ID (Prefix: PD6000)
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  placeholder="PD6000"
                  value={attendanceId}
                  onChange={handleAttendanceChange}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Users size={13} style={{ color: "#2563eb" }} />
                  Gender
                </label>
                <Select
                  options={GENDER_OPTIONS}
                  value={GENDER_OPTIONS.find((g) => g.value === gender) || GENDER_OPTIONS[0]}
                  onChange={(opt) => setGender(opt?.value || "Female")}
                  isSearchable={false}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                    ...standard38SelectStyles,
                    menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                  }}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Calendar size={13} style={{ color: "#2563eb" }} />
                  Academic Session
                </label>
                <Select
                  options={SESSION_OPTIONS}
                  value={
                    SESSION_OPTIONS.find((s) => s.value === academicSession) || {
                      value: academicSession,
                      label: academicSession,
                    }
                  }
                  onChange={(opt) => setAcademicSession(opt?.value || "2026-27")}
                  isSearchable
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                    ...standard38SelectStyles,
                    menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                  }}
                />
              </div>

              {/* Row 3: Parents Info */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <User size={13} style={{ color: "#2563eb" }} />
                  Father's Name
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  placeholder="Enter father's name"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Phone size={13} style={{ color: "#2563eb" }} />
                  Father's Contact
                </label>
                <input
                  type="tel"
                  className="adm-form-control"
                  placeholder="Enter father's mobile number"
                  value={fatherContact}
                  onChange={(e) => setFatherContact(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <User size={13} style={{ color: "#2563eb" }} />
                  Mother's Name
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  placeholder="Enter mother's name"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                />
              </div>

              {/* Row 4: Mother's Contact, Address 1, Address 2 */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Phone size={13} style={{ color: "#2563eb" }} />
                  Mother's Contact
                </label>
                <input
                  type="tel"
                  className="adm-form-control"
                  placeholder="Enter mother's mobile number"
                  value={motherContact}
                  onChange={(e) => setMotherContact(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <MapPin size={13} style={{ color: "#2563eb" }} />
                  Address 1
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  placeholder="House / Flat / Street"
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                />
              </div>

              <div className="adm-form-field">
                <label className="adm-field-label">
                  <MapPin size={13} style={{ color: "#2563eb" }} />
                  Address 2
                </label>
                <input
                  type="text"
                  className="adm-form-control"
                  placeholder="Locality / City / Pincode / State"
                  value={address2}
                  onChange={(e) => setAddress2(e.target.value)}
                />
              </div>

              {/* Row 5: Branch & Full-width Address */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Building2 size={13} style={{ color: "#2563eb" }} />
                  Centre / Branch
                </label>
                <Select
                  options={branches.map((b) => ({
                    value: String(b.ID),
                    label: b.branchname,
                  }))}
                  value={
                    branches
                      .map((b) => ({ value: String(b.ID), label: b.branchname }))
                      .find((opt) => opt.value === String(branchId)) || null
                  }
                  onChange={(opt) => setBranchId(opt ? opt.value : "")}
                  placeholder="Select branch / centre"
                  isClearable
                  isSearchable
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                    ...standard38SelectStyles,
                    menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                  }}
                />
              </div>

              <div className="adm-form-field" style={{ gridColumn: "span 2" }}>
                <label className="adm-field-label">
                  <MapPin size={13} style={{ color: "#2563eb" }} />
                  Address
                </label>
                <textarea
                  className="adm-form-control"
                  style={{
                    height: "54px",
                    padding: "8px 12px",
                    resize: "none",
                  }}
                  placeholder="Enter complete address (optional if Address 1 / Address 2 provided)"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            {/* Notice that Student ID will be generated */}
            <div
              style={{
                background: "#eff6ff",
                border: "1px dashed #bfdbfe",
                borderRadius: "8px",
                padding: "9px 13px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "12px",
                color: "#1e40af",
                marginTop: "12px",
              }}
            >
              <Sparkles size={16} style={{ color: "#2563eb", flexShrink: 0 }} />
              <span>
                <b>Auto-Generated ID &amp; Default Login:</b> A Student ID will be generated
                automatically. Student Panel login defaults to <b>Email</b> as username and{" "}
                <b>Phone Number</b> as password (changeable later in Student Panel Profile).
              </span>
            </div>
          </div>

          {/* Modal Footer */}
          <div
            className="adm-modal-footer"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "14px 24px",
              gap: "12px",
            }}
          >
            <button
              type="submit"
              className="btn-adm-complete-enroll"
              disabled={submitting}
              style={{
                width: "auto",
                marginTop: 0,
                height: "38px",
                padding: "0 20px",
                fontSize: "13.5px",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                cursor: submitting ? "not-allowed" : "pointer",
              }}
            >
              <UserPlus size={16} />
              {submitting
                ? "Registering Student..."
                : "Register Student & Generate ID"}
            </button>

            <button
              type="button"
              className="btn-adm-cancel"
              onClick={onClose}
              disabled={submitting}
              style={{ height: "38px" }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddStudentModal;
