import React, { useState } from "react";
import { Save, CheckCircle, AlertCircle } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./ChangePasswordPage.css";
const ChangePasswordPage = () => {
    const { user } = useAuth();
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [successMsg, setSuccessMsg] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSuccessMsg("");
        setErrorMsg("");
        if (!oldPassword || !newPassword || !confirmPassword) {
            setErrorMsg("Please fill in all password fields.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setErrorMsg("New password and confirm password do not match.");
            return;
        }
        if (newPassword.length < 4) {
            setErrorMsg("Password must be at least 4 characters long.");
            return;
        }
        setLoading(true);
        try {
            const res = await crmAPI.changePassword({
                contact: user?.contact || "",
                oldPassword,
                newPassword,
            });
            if (res.data?.success) {
                setSuccessMsg("Password updated successfully!");
                setOldPassword("");
                setNewPassword("");
                setConfirmPassword("");
            }
            else {
                setErrorMsg(res.data?.message || "Failed to update password.");
            }
        }
        catch (err) {
            setErrorMsg(err.response?.data?.message || "Error updating password. Please check your current password.");
        }
        finally {
            setLoading(false);
        }
    };
    return (<AdminLayout pageName="CHANGE/UPDATE SETTINGS">
      <div className="cp-page-container">
        <div className="cp-card">
          <h4 className="cp-title">CHANGE PASSWORD</h4>

          {errorMsg && (<div className="cp-alert error">
              <AlertCircle size={16}/>
              <span>{errorMsg}</span>
            </div>)}

          {successMsg && (<div className="cp-alert success">
              <CheckCircle size={16}/>
              <span>{successMsg}</span>
            </div>)}

          <form onSubmit={handleSubmit}>
            <div className="cp-grid">
              {/* Column 1: Current Password */}
              <div className="cp-field-col">
                <label className="cp-field-label">Current Password</label>
                <input type="password" className="cp-input" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} required/>
              </div>

              {/* Column 2: New Password */}
              <div className="cp-field-col">
                <label className="cp-field-label">New Password</label>
                <input type="password" className="cp-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required/>
              </div>

              {/* Column 3: Confirm Password */}
              <div className="cp-field-col">
                <label className="cp-field-label">Confirm Password</label>
                <input type="password" className="cp-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required/>
              </div>
            </div>

            {/* Bottom Action: Save Button matching Screenshot */}
            <div className="cp-action-row">
              <button type="submit" className="btn-cp-save" disabled={loading}>
                <Save size={14}/>
                <span>{loading ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </AdminLayout>);
};
export default ChangePasswordPage;
