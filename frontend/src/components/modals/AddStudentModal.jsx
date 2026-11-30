import React, { useState } from "react";
import { UserPlus, User, Phone, Mail, MapPin, Sparkles, X } from "lucide-react";
import { crmAPI } from "../../services/api";
import { showSuccess, showError, showWarning } from "../../utils/sweetalert";
import "../../pages/AdmissionsPage.css";

const AddStudentModal = ({ isOpen, onClose, onStudentCreated }) => {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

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

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        contact: contact.trim(),
        email: email.trim(),
        username: email.trim(),
        password: contact.trim(),
        address: address.trim(),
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
        `Student "${name.trim()}" registered successfully! Student ID: #${generatedId}. Default Student Panel login — Username: ${email.trim()}, Password: ${contact.trim()}`
      );

      // Reset form
      setName("");
      setContact("");
      setEmail("");
      setAddress("");

      if (onStudentCreated) {
        onStudentCreated(
          {
            ID: res.data?.studentId,
            student_id: generatedId,
            name: payload.name,
            contact: payload.contact,
            email: payload.email,
            address: payload.address,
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
        style={{ maxWidth: "560px" }}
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
                Enter student details to generate a student ID and create profile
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
          <div className="adm-modal-body" style={{ padding: "18px 24px 14px 24px" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              {/* Student Name */}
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

              {/* Phone Number */}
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

              {/* Email Address */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <Mail size={13} style={{ color: "#2563eb" }} />
                  Email Address <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="email"
                  className="adm-form-control"
                  required
                  placeholder="student@example.com (used as login username)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {/* Address */}
              <div className="adm-form-field">
                <label className="adm-field-label">
                  <MapPin size={13} style={{ color: "#2563eb" }} />
                  Address
                </label>
                <textarea
                  className="adm-form-control"
                  style={{
                    height: "64px",
                    padding: "8px 12px",
                    resize: "none",
                  }}
                  placeholder="Enter complete address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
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
            {/* Register button aligned opposite to Cancel button */}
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
