import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { Link } from "react-router-dom";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Lock,
  CheckCircle2,
  Shield,
  GraduationCap,
  Users,
  CreditCard,
  Building,
  AlertCircle,
  Key,
} from "lucide-react";
import "./ProfilePage.css";

const ProfilePage = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");
  const [passLoading, setPassLoading] = useState(false);

  // Form editable fields
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [schoolCollege, setSchoolCollege] = useState("");

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await API.get("/profile");
      if (res.data.success) {
        const p = res.data.profile;
        setProfile(p);
        setEmail(p.email || "");
        setAddress(p.address || "");
        setCity(p.city || "");
        setState(p.state || "");
        setPincode(p.pincode || "");
        setEmergencyContact(p.emergency_contact || "");
        setSchoolCollege(p.school_college || "");
      }
    } catch (_err) {
      console.error("Fetch profile error:", _err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSaving(true);
    try {
      const res = await API.put("/profile", {
        email,
        address,
        city,
        state,
        pincode,
        emergency_contact: emergencyContact,
        school_college: schoolCollege,
      });
      if (res.data.success) {
        setMsg(res.data.message || "Profile details updated successfully!");
        fetchProfile();
      }
    } catch (e) {
      setErr(e.response?.data?.message || "Failed to update profile details");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");

    if (newPassword !== confirmPassword) {
      setPassErr("New passwords do not match.");
      return;
    }
    if (newPassword.length < 6) {
      setPassErr("New password must be at least 6 characters.");
      return;
    }

    setPassLoading(true);
    try {
      const res = await API.post("/auth/set-password", {
        currentPassword,
        newPassword,
      });
      if (res.data.success) {
        setPassMsg("Password updated successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (e) {
      setPassErr(e.response?.data?.message || "Failed to update password. Check your current password.");
    } finally {
      setPassLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <Header title="My Profile" subtitle="Loading your student profile..." />
        <div className="page-body">
          <div className="empty-box">Loading profile details...</div>
        </div>
      </>
    );
  }

  const studentInitial = (profile?.name || "S").charAt(0).toUpperCase();

  return (
    <>
      <Header
        title="My Profile"
        subtitle="Manage your personal information, address, and password settings"
      />

      <div className="page-body">
        {/* Top Hero Student Profile Card */}
        <div className="profile-hero-card">
          {/* Top Decorative Gradient Banner */}
          <div className="profile-hero-banner">
            <div className="profile-banner-decor-1" />
            <div className="profile-banner-decor-2" />
          </div>

          {/* Profile Identity Bar */}
          <div className="profile-hero-content">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar-circle">
                {studentInitial}
                <div className="profile-avatar-badge" title="Active Student" />
              </div>

              <div className="profile-hero-info">
                <h2 className="profile-student-name">{profile?.name || "Student"}</h2>
                <div className="profile-badges-strip">
                  <span className="profile-pill profile-pill-blue">
                    <Shield size={12} />
                    <span>ID: #{profile?.student_id || profile?.ID}</span>
                  </span>

                  {profile?.admission_no && (
                    <span className="profile-pill profile-pill-purple">
                      <span>Reg: {profile.admission_no}</span>
                    </span>
                  )}

                  {profile?.enrolled_course && (
                    <span className="profile-pill profile-pill-green">
                      <GraduationCap size={12} />
                      <span>{profile.enrolled_course}</span>
                    </span>
                  )}

                  {profile?.enrolled_batch && (
                    <span className="profile-pill profile-pill-blue">
                      <Users size={12} />
                      <span>Batch: {profile.enrolled_batch}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Contact Strip */}
          <div className="profile-hero-quick-meta">
            <div className="profile-meta-item">
              <Phone size={14} />
              <span>{profile?.contact || "No contact"}</span>
            </div>
            <div className="profile-meta-item">
              <Mail size={14} />
              <span>{profile?.email || "No email"}</span>
            </div>
            <div className="profile-meta-item">
              <MapPin size={14} />
              <span>{profile?.city ? `${profile.city}, ${profile.state || ""}` : "Campus Center"}</span>
            </div>
            <div className="profile-meta-item">
              <Calendar size={14} />
              <span>
                Enrolled:{" "}
                {profile?.admission_date
                  ? new Date(profile.admission_date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                  : "Active Session"}
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Grid Layout */}
        <div className="profile-grid-layout">
          {/* Left Column: Personal Details Form */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <User size={18} color="#4f46e5" />
                <span>Personal Details</span>
              </div>
            </div>

            {msg && (
              <div className="profile-alert-success">
                <CheckCircle2 size={16} />
                <span>{msg}</span>
              </div>
            )}
            {err && (
              <div className="profile-alert-error">
                <AlertCircle size={16} />
                <span>{err}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile}>
              {/* Full Name & Mobile (Read Only) */}
              <div className="profile-form-grid">
                <div className="profile-form-group">
                  <label className="profile-label">
                    <span>Full Name (Registered)</span>
                    <Lock size={12} color="var(--text-muted)" />
                  </label>
                  <div className="profile-input-wrap">
                    <User size={15} className="profile-input-icon" />
                    <input
                      type="text"
                      disabled
                      value={profile?.name || ""}
                      className="profile-input"
                    />
                  </div>
                </div>

                <div className="profile-form-group">
                  <label className="profile-label">
                    <span>Registered Mobile</span>
                    <Lock size={12} color="var(--text-muted)" />
                  </label>
                  <div className="profile-input-wrap">
                    <Phone size={15} className="profile-input-icon" />
                    <input
                      type="text"
                      disabled
                      value={profile?.contact || ""}
                      className="profile-input"
                    />
                  </div>
                </div>
              </div>

              {/* Email & Emergency Contact */}
              <div className="profile-form-grid">
                <div className="profile-form-group">
                  <label className="profile-label">Email Address</label>
                  <div className="profile-input-wrap">
                    <Mail size={15} className="profile-input-icon" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="profile-input"
                    />
                  </div>
                </div>

                <div className="profile-form-group">
                  <label className="profile-label">Emergency / Guardian Contact</label>
                  <div className="profile-input-wrap">
                    <Phone size={15} className="profile-input-icon" />
                    <input
                      type="text"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="profile-input"
                    />
                  </div>
                </div>
              </div>

              {/* School / College */}
              <div className="profile-form-group full-width">
                <label className="profile-label">School / College / Institute</label>
                <div className="profile-input-wrap">
                  <GraduationCap size={15} className="profile-input-icon" />
                  <input
                    type="text"
                    value={schoolCollege}
                    onChange={(e) => setSchoolCollege(e.target.value)}
                    placeholder="Enter your current or previous school/college"
                    className="profile-input"
                  />
                </div>
              </div>

              {/* Postal Address */}
              <div className="profile-form-group full-width">
                <label className="profile-label">Postal Address</label>
                <div className="profile-input-wrap">
                  <MapPin size={15} className="profile-input-icon" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat No., Street, Landmark"
                    className="profile-input"
                  />
                </div>
              </div>

              {/* City, State, Pincode */}
              <div className="profile-form-grid" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
                <div className="profile-form-group">
                  <label className="profile-label">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="profile-input profile-input-noicon"
                  />
                </div>

                <div className="profile-form-group">
                  <label className="profile-label">State</label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    className="profile-input profile-input-noicon"
                  />
                </div>

                <div className="profile-form-group">
                  <label className="profile-label">Pincode</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="Pincode"
                    className="profile-input profile-input-noicon"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary"
                style={{ padding: "10px 22px" }}
              >
                {saving ? "Saving Changes..." : "Save Profile Details"}
              </button>
            </form>
          </div>

          {/* Right Column: Security Card & Academic Summary */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Password & Security Card */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Key size={18} color="#7c3aed" />
                  <span>Password & Security</span>
                </div>
              </div>

              {passMsg && (
                <div className="profile-alert-success">
                  <CheckCircle2 size={16} />
                  <span>{passMsg}</span>
                </div>
              )}
              {passErr && (
                <div className="profile-alert-error">
                  <AlertCircle size={16} />
                  <span>{passErr}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword}>
                <div className="profile-form-group" style={{ marginBottom: "12px" }}>
                  <label className="profile-label">Current Password</label>
                  <div className="profile-input-wrap">
                    <Lock size={15} className="profile-input-icon" />
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="profile-input"
                    />
                  </div>
                </div>

                <div className="profile-form-group" style={{ marginBottom: "12px" }}>
                  <label className="profile-label">New Password</label>
                  <div className="profile-input-wrap">
                    <Lock size={15} className="profile-input-icon" />
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="profile-input"
                    />
                  </div>
                </div>

                <div className="profile-form-group" style={{ marginBottom: "16px" }}>
                  <label className="profile-label">Confirm New Password</label>
                  <div className="profile-input-wrap">
                    <Lock size={15} className="profile-input-icon" />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="profile-input"
                    />
                  </div>
                  <div className="profile-security-check">
                    <Shield size={12} color="#10b981" />
                    <span>Password must be at least 6 characters long</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passLoading}
                  className="btn btn-secondary"
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  {passLoading ? "Updating..." : "Update Password"}
                </button>
              </form>
            </div>


          </div>
        </div>
      </div>
    </>
  );
};

export default ProfilePage;
