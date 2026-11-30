import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { crmAPI } from "../../services/api";
import { showSuccess, showError } from "../../utils/sweetalert";
import "../../pages/CollegeLeadsPage.css";

const CollegeAllotmentModal = ({
  lead,
  availableColleges = [],
  onClose,
  onSuccess,
}) => {
  const [selectedColleges, setSelectedColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!lead) return;
    setCollegeSearch("");
    setSelectedColleges(
      (lead.collegelist || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
  }, [lead]);

  if (!lead) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    const normalizedIds = selectedColleges
      .map((sel) => {
        const selTrim = String(sel).trim();
        const found = availableColleges.find(
          (c) =>
            String(c.id) === selTrim ||
            c.name.toLowerCase() === selTrim.toLowerCase()
        );
        return found ? String(found.id) : selTrim;
      })
      .filter(Boolean);
    const collegeValue = Array.from(new Set(normalizedIds)).join(",");
    try {
      await crmAPI.allotManagerLead(lead.ID, collegeValue);
      showSuccess("Updated", "College allotment updated successfully.");
      onClose?.();
      onSuccess?.();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update college.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="college-modal-overlay" onClick={onClose}>
      <div className="college-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="college-modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: "15px" }}>College Details</h3>
            <div style={{ fontSize: "11px", color: "#ddd", marginTop: "2px" }}>
              Lead: <b>{lead.name || "Lead"}</b> (ID: {lead.ID})
            </div>
          </div>
          <button
            type="button"
            className="college-modal-close-btn"
            onClick={onClose}
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              padding: "10px 14px",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              background: "#f8fafc",
            }}
          >
            <input
              type="text"
              placeholder="Search college..."
              value={collegeSearch}
              onChange={(e) => setCollegeSearch(e.target.value)}
              style={{
                flex: 1,
                height: "30px",
                padding: "4px 10px",
                borderRadius: "4px",
                border: "1px solid #cbd5e1",
                fontSize: "12.5px",
              }}
            />
            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: "#0b3d79",
                whiteSpace: "nowrap",
              }}
            >
              Selected: {selectedColleges.length}
            </span>
          </div>

          <div className="college-modal-table-wrap">
            <table className="college-modal-table">
              <thead>
                <tr>
                  <th className="center" style={{ width: "45px" }}>
                    SN
                  </th>
                  <th className="center" style={{ width: "45px" }}>
                    #
                  </th>
                  <th>College Name</th>
                  <th style={{ width: "85px", textAlign: "center" }}>
                    College ID
                  </th>
                </tr>
              </thead>
              <tbody>
                {availableColleges
                  .filter(
                    (c) =>
                      !collegeSearch.trim() ||
                      c.name
                        .toLowerCase()
                        .includes(collegeSearch.toLowerCase()) ||
                      String(c.id).includes(collegeSearch.trim())
                  )
                  .map((col, index) => {
                    const colIdStr = String(col.id).trim();
                    const isChecked = selectedColleges.some(
                      (sel) =>
                        String(sel).trim() === colIdStr ||
                        String(sel).trim().toLowerCase() ===
                          col.name.toLowerCase()
                    );
                    const toggleCol = () => {
                      const nameStr = col.name.toLowerCase();
                      setSelectedColleges((prev) => {
                        const exists = prev.some(
                          (p) =>
                            String(p).trim() === colIdStr ||
                            String(p).trim().toLowerCase() === nameStr
                        );
                        if (exists) {
                          return prev.filter(
                            (p) =>
                              String(p).trim() !== colIdStr &&
                              String(p).trim().toLowerCase() !== nameStr
                          );
                        }
                        return [...prev, colIdStr];
                      });
                    };
                    return (
                      <tr
                        key={colIdStr}
                        onClick={toggleCol}
                        style={{
                          cursor: "pointer",
                          background: isChecked ? "#f0f8ff" : undefined,
                        }}
                      >
                        <td className="col-sn center">{index + 1}</td>
                        <td
                          className="col-check center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={toggleCol}
                          />
                        </td>
                        <td
                          className="col-name"
                          style={{
                            fontWeight: isChecked ? 600 : 400,
                            color: isChecked ? "#0066cc" : "inherit",
                          }}
                        >
                          {col.name}
                        </td>
                        <td
                          style={{
                            textAlign: "center",
                            fontWeight: 600,
                            color: "#555",
                          }}
                        >
                          {col.id}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          <div className="college-modal-footer">
            <button
              type="submit"
              className="btn-update-college-submit"
              disabled={updating}
            >
              {updating ? "Updating..." : "Update College"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CollegeAllotmentModal;
