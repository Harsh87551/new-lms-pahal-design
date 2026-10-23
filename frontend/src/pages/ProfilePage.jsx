import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  Phone,
  Building2,
  ShieldCheck,
  User,
  Edit3,
  Save,
  CheckCircle,
  AlertCircle,
  MapPin,
  Briefcase,
  KeyRound,
  X,
  Shield,
  BadgeCheck,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import "./ProfilePage.css";
const ProfilePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  // Form states
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formDesignation, setFormDesignation] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const fetchProfile = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await crmAPI.getProfile({
        userId: user.id,
        contact: user.contact,
        email: user.email,
      });
      if (res.data?.success && res.data.profile) {
        const p = res.data.profile;
        setProfile(p);
        setFormName(p.name || user.name || "");
        setFormEmail(p.email || user.email || "");
        setFormContact(p.contact || user.contact || "");
        setFormDesignation(p.designation || user.designation || "");
        setFormCity(p.city || p.center || user.center || "");
        setFormAddress(p.address || "");
      } else {
        setProfile(user);
        setFormName(user.name || "");
        setFormEmail(user.email || "");
        setFormContact(user.contact || "");
        setFormDesignation(user.designation || "");
        setFormCity(user.center || "");
      }
    } catch (err) {
      console.error("Failed to load profile:", err);
      if (user) {
        setProfile(user);
        setFormName(user.name || "");
        setFormEmail(user.email || "");
        setFormContact(user.contact || "");
        setFormDesignation(user.designation || "");
        setFormCity(user.center || "");
      }
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchProfile();
  }, [user?.id, user?.contact, user?.email]);
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const targetId = profile?.ID || profile?.id || user?.id;
    if (!targetId) {
      setMessage({
        type: "error",
        text: "Unable to identify active user record.",
      });
      setSaving(false);
      return;
    }
    try {
      const res = await crmAPI.updateProfile({
        id: targetId,
        name: formName,
        email: formEmail,
        contact: formContact,
        designation: formDesignation,
        city: formCity,
        address: formAddress,
      });
      if (res.data?.success) {
        setMessage({
          type: "success",
          text: "Profile credentials updated successfully!",
        });
        setIsEditing(false);
        await fetchProfile();
      } else {
        setMessage({
          type: "error",
          text: res.data?.message || "Failed to update profile.",
        });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Error saving profile.",
      });
    } finally {
      setSaving(false);
    }
  };
  const displayName = profile?.name || user?.name || "User";
  const displayDesignation =
    profile?.designation || user?.designation || "Web Admin";
  const displayEmail = profile?.email || user?.email || "—";
  const displayContact = profile?.contact || user?.contact || "—";
  const displayCity =
    profile?.city || profile?.center || user?.center || "Delhi";
  const displayAddress = profile?.address || "—";
  const targetId = profile?.ID || profile?.id || user?.id || "1";
  return (
    <AdminLayout
      title="User Profile & Credentials"
      subtitle="Manage your administrative credentials, personal details, contact information, and assigned center access."
      pageName="User Profile"
    >
      <div className="profile-page-container">
        {/* Feedback Message */}
        {message && (
          <div
            className={`profile-alert ${message.type === "success" ? "profile-alert-success" : "profile-alert-error"}`}
          >
            {message.type === "success" ? (
              <CheckCircle size={18} />
            ) : (
              <AlertCircle size={18} />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {loading ? (
          <div className="profile-loading-box">
            <div className="profile-spinner"></div>
            <span>Loading user credentials and profile details...</span>
          </div>
        ) : (
          <div className="profile-main-grid">
            {/* LEFT: Identity Card */}
            <div className="profile-id-card">
              <div className="profile-cover-gradient">
                <span className="profile-cover-badge">
                  {user?.role || "Staff"}
                </span>
              </div>

              <div className="profile-avatar-wrapper">
                <div className="profile-avatar-circle">
                  {profile?.pic || user?.pic ? (
                    <img
                      src={profile?.pic || user?.pic}
                      alt={displayName}
                      className="profile-avatar-img"
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                  ) : (
                    displayName.charAt(0).toUpperCase()
                  )}
                </div>

                <h2 className="profile-name-text">{displayName}</h2>

                <span className="profile-role-badge">
                  <BadgeCheck size={14} />
                  {displayDesignation}
                </span>

                <span className="profile-id-subtext">User ID: #{targetId}</span>

                {/* Quick 3-Metric Summary */}
                <div className="profile-metrics-row">
                  <div className="profile-metric-col">
                    <span className="metric-num">Verified</span>
                    <span className="metric-lbl">Status</span>
                  </div>
                  <div
                    className="profile-metric-col"
                    style={{
                      borderLeft: "1px solid #e2e8f0",
                      borderRight: "1px solid #e2e8f0",
                    }}
                  >
                    <span className="metric-num">Level 1</span>
                    <span className="metric-lbl">Role</span>
                  </div>
                  <div className="profile-metric-col">
                    <span className="metric-num">{displayCity}</span>
                    <span className="metric-lbl">Center</span>
                  </div>
                </div>

                {/* Quick Contact Rows */}
                <div className="profile-contact-list">
                  <div className="profile-contact-item">
                    <div className="profile-contact-icon icon-blue">
                      <Mail size={15} />
                    </div>
                    <div className="profile-contact-info">
                      <span className="contact-lbl">Email Address</span>
                      <span className="contact-val">{displayEmail}</span>
                    </div>
                  </div>

                  <div className="profile-contact-item">
                    <div className="profile-contact-icon icon-emerald">
                      <Phone size={15} />
                    </div>
                    <div className="profile-contact-info">
                      <span className="contact-lbl">Contact Number</span>
                      <span className="contact-val">{displayContact}</span>
                    </div>
                  </div>

                  <div className="profile-contact-item">
                    <div className="profile-contact-icon icon-purple">
                      <Building2 size={15} />
                    </div>
                    <div className="profile-contact-info">
                      <span className="contact-lbl">Assigned Center</span>
                      <span className="contact-val">{displayCity}</span>
                    </div>
                  </div>

                  <div className="profile-contact-item">
                    <div className="profile-contact-icon icon-amber">
                      <ShieldCheck size={15} />
                    </div>
                    <div className="profile-contact-info">
                      <span className="contact-lbl">Security Level</span>
                      <span className="contact-val">Active Admin Access</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Detailed Information / Edit Form */}
            <div className="profile-details-card">
              <div className="profile-details-header">
                <div className="profile-details-title-wrap">
                  <h3>
                    <User size={20} color="#2563eb" />
                    {isEditing
                      ? "Edit Account & System Details"
                      : "Account & System Information"}
                  </h3>
                  <p>
                    {isEditing
                      ? "Update your personal credentials, contact info, and official location."
                      : "Detailed administrative profile and authorized system credentials."}
                  </p>
                </div>
              </div>

              {isEditing ? (
                /* EDIT MODE FORM */
                <form onSubmit={handleSaveProfile}>
                  <div className="profile-form-grid">
                    <div className="profile-form-group">
                      <label className="profile-form-label">Full Name *</label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <User size={16} />
                        </span>
                        <input
                          type="text"
                          className="profile-input"
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          placeholder="Enter your full name"
                          required
                        />
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">
                        Designation / Role Title
                      </label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <Briefcase size={16} />
                        </span>
                        <input
                          type="text"
                          className="profile-input"
                          value={formDesignation}
                          onChange={(e) => setFormDesignation(e.target.value)}
                          placeholder="e.g. Web Admin, Academic Counselor"
                        />
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">
                        Contact Number *
                      </label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <Phone size={16} />
                        </span>
                        <input
                          type="text"
                          className="profile-input"
                          value={formContact}
                          onChange={(e) => setFormContact(e.target.value)}
                          placeholder="10-digit mobile number"
                          required
                        />
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">
                        Email Address *
                      </label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <Mail size={16} />
                        </span>
                        <input
                          type="email"
                          className="profile-input"
                          value={formEmail}
                          onChange={(e) => setFormEmail(e.target.value)}
                          placeholder="email@example.com"
                          required
                        />
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">
                        Assigned Center / City
                      </label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <Building2 size={16} />
                        </span>
                        <input
                          type="text"
                          className="profile-input"
                          value={formCity}
                          onChange={(e) => setFormCity(e.target.value)}
                          placeholder="e.g. Delhi, Lucknow, Bengaluru"
                        />
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">
                        Official Branch Address
                      </label>
                      <div className="profile-input-wrap">
                        <span className="profile-input-icon">
                          <MapPin size={16} />
                        </span>
                        <input
                          type="text"
                          className="profile-input"
                          value={formAddress}
                          onChange={(e) => setFormAddress(e.target.value)}
                          placeholder="Street, Building, or Center Address"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="profile-form-footer">
                    <button
                      type="button"
                      className="btn-profile-cancel"
                      onClick={() => setIsEditing(false)}
                      disabled={saving}
                    >
                      <X size={15} /> Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={saving}
                      className="btn-profile-save"
                    >
                      <Save size={15} />
                      {saving ? "Saving Changes..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : (
                /* VIEW MODE TILES */
                <div>
                  {/* Section 1 */}
                  <div className="profile-section-heading">
                    <User size={14} /> Personal &amp; Professional Profile
                  </div>

                  <div className="profile-fields-grid">
                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <User size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">Full Name</span>
                        <span className="profile-field-value">
                          {displayName}
                        </span>
                      </div>
                    </div>

                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <Briefcase size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">Designation</span>
                        <span className="profile-field-value">
                          {displayDesignation}
                        </span>
                      </div>
                    </div>

                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <Phone size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">
                          Contact Number
                        </span>
                        <span className="profile-field-value">
                          {displayContact}
                        </span>
                      </div>
                    </div>

                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <Mail size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">
                          Email Address
                        </span>
                        <span className="profile-field-value">
                          {displayEmail}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section 2 */}
                  <div
                    className="profile-section-heading"
                    style={{ marginTop: "26px" }}
                  >
                    <Building2 size={14} /> Center &amp; Location Details
                  </div>

                  <div className="profile-fields-grid">
                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <Building2 size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">
                          Assigned Center
                        </span>
                        <span className="profile-field-value">
                          {displayCity}
                        </span>
                      </div>
                    </div>

                    <div className="profile-field-box">
                      <div className="profile-field-icon">
                        <MapPin size={18} />
                      </div>
                      <div className="profile-field-content">
                        <span className="profile-field-label">
                          Official Address
                        </span>
                        <span className="profile-field-value">
                          {displayAddress}
                        </span>
                      </div>
                    </div>

                    <div
                      className="profile-field-box"
                      style={{ gridColumn: "span 2" }}
                    >
                      <div
                        className="profile-field-icon"
                        style={{ color: "#16a34a" }}
                      >
                        <ShieldCheck size={20} />
                      </div>
                      <div
                        className="profile-field-content"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "8px",
                        }}
                      >
                        <div>
                          <span className="profile-field-label">
                            Account &amp; Access Status
                          </span>
                          <span
                            className="profile-field-value"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <span className="profile-badge-verified">
                              <ShieldCheck size={13} /> Active Verified Account
                            </span>
                          </span>
                        </div>
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          Full LMS Privileges Active
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Security Strip */}
                  <div className="profile-security-strip">
                    <div className="profile-security-left">
                      <Shield size={16} />
                      <span>
                        Security &amp; Password Settings: Keep your account
                        credentials safe and up to date.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="profile-security-btn"
                      onClick={() => navigate("/change-password")}
                    >
                      Update Password &rarr;
                    </button>
                  </div>

                  {/* Bottom Actions: Edit Profile & Change Password */}
                  <div className="profile-bottom-actions">
                    <button
                      type="button"
                      className="btn-profile-primary"
                      onClick={() => {
                        setMessage(null);
                        setIsEditing(true);
                      }}
                    >
                      <Edit3 size={15} /> Edit Profile
                    </button>

                    <button
                      type="button"
                      className="btn-profile-secondary"
                      onClick={() => navigate("/change-password")}
                    >
                      <KeyRound size={15} /> Change Password
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
export default ProfilePage;
