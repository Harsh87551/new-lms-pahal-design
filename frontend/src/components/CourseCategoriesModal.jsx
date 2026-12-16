import React, { useState, useEffect, useCallback, useMemo } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "./common/ReactSelectStyles";
import { lmsAPI, resolveUploadUrl } from "../services/api";
import { showSuccess, showError, showConfirm } from "../utils/sweetalert";
import {
  X,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  UploadCloud,
  Tag,
  CheckCircle2,
} from "lucide-react";

const CourseCategoriesModal = ({ isOpen, onClose, courses = [] }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [icon, setIcon] = useState("");
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [sortorder, setSortorder] = useState("50");
  const [status, setStatus] = useState(1);
  const [hide, setHide] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await lmsAPI.getCourseCategories({ hide: showHidden ? "all" : "0" });
      if (res.data?.success) {
        setCategories(res.data.categories || []);
      }
    } catch (err) {
      console.error("Load course categories error:", err);
      showError("Failed to load course categories");
    } finally {
      setLoading(false);
    }
  }, [showHidden]);

  useEffect(() => {
    if (isOpen) fetchCategories();
  }, [isOpen, fetchCategories]);

  const courseOptions = useMemo(
    () => (courses || []).map((c) => ({ value: String(c.ID), label: c.coursename })),
    [courses]
  );

  const resetForm = () => {
    setEditingId(null);
    setCategoryName("");
    setIcon("");
    setSelectedCourseIds([]);
    setSortorder("50");
    setStatus(1);
    setHide(0);
  };

  const handleEdit = (cat) => {
    setEditingId(cat.id);
    setCategoryName(cat.category_name || "");
    setIcon(cat.icon || "");
    setSelectedCourseIds(
      Array.isArray(cat.course_ids)
        ? cat.course_ids.map(String)
        : String(cat.course_id || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
    );
    setSortorder(String(cat.sortorder ?? 50));
    setStatus(Number(cat.status) === 0 ? 0 : 1);
    setHide(Number(cat.hide) === 1 ? 1 : 0);
  };

  const handleIconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIcon(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await lmsAPI.uploadDocument(fd);
      if (res.data?.success) {
        setIcon(res.data.url || res.data.fileUrl || "");
        showSuccess("Icon uploaded!");
      } else {
        showError(res.data?.message || "Failed to upload icon");
      }
    } catch {
      showError("Icon upload failed");
    } finally {
      setUploadingIcon(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!categoryName.trim()) {
      showError("Category name is required (e.g. NID, NIFT)");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        category_name: categoryName.trim(),
        icon: icon.trim() || null,
        course_id: selectedCourseIds.join(","),
        sortorder: Number(sortorder) || 50,
        status,
        hide,
      };
      if (editingId) {
        await lmsAPI.updateCourseCategory(editingId, payload);
        showSuccess("Course category updated!");
      } else {
        await lmsAPI.createCourseCategory(payload);
        showSuccess("Course category created!");
      }
      resetForm();
      fetchCategories();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    try {
      await lmsAPI.toggleCourseCategoryStatus(cat.id, Number(cat.status) === 1 ? 0 : 1);
      fetchCategories();
    } catch {
      showError("Failed to toggle status");
    }
  };

  const handleToggleHide = async (cat) => {
    try {
      await lmsAPI.toggleCourseCategoryHide(cat.id, Number(cat.hide) === 1 ? 0 : 1);
      fetchCategories();
    } catch {
      showError("Failed to toggle visibility");
    }
  };

  const handleDelete = async (cat) => {
    const ok = await showConfirm({
      title: "Delete Category?",
      text: `Delete "${cat.category_name}"?`,
      confirmButtonText: "Delete",
    });
    if (!ok) return;
    try {
      await lmsAPI.deleteCourseCategory(cat.id);
      showSuccess("Deleted");
      fetchCategories();
    } catch {
      showError("Failed to delete category");
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1300,
        padding: "16px",
      }}
    >
      <div
        style={{
          background: "#ffffff",
          borderRadius: "12px",
          width: "100%",
          maxWidth: "960px",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 50px rgba(0,0,0,0.28)",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            background: "#0f172a",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Tag size={18} color="#38bdf8" />
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>
              Course Categories (Exam Tabs &amp; Grouped Courses)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "none", border: "none", color: "#cbd5e1", cursor: "pointer" }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: "18px 20px", overflowY: "auto", flex: 1 }}>
          {/* Add / Edit Form */}
          <form
            onSubmit={handleSubmit}
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "14px 16px",
              marginBottom: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>
                {editingId ? `Editing Category #${editingId}` : "Add New Exam Category (e.g. NID, NIFT)"}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  style={{ fontSize: "12px", color: "#dc2626", background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "10px", marginBottom: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  Category Name *
                </label>
                <input
                  type="text"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g. NID"
                  required
                  style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  Sort Order
                </label>
                <input
                  type="number"
                  value={sortorder}
                  onChange={(e) => setSortorder(e.target.value)}
                  style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "10px", marginBottom: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  Courses Under This Tab (e.g. NID DAT, NID Mdes, NID Bdes)
                </label>
                <Select
                  isMulti
                  options={courseOptions}
                  value={courseOptions.filter((o) => selectedCourseIds.includes(o.value))}
                  onChange={(opts) => setSelectedCourseIds((opts || []).map((o) => o.value))}
                  styles={standard38SelectStyles}
                  placeholder="Select courses to group..."
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  Icon URL or Upload
                </label>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    type="text"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="/uploads/... or icon name"
                    style={{ flex: 1, height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                  />
                  <label
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "6px",
                      background: "#eff6ff",
                      border: "1px solid #bfdbfe",
                      color: "#1d4ed8",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <UploadCloud size={14} />
                    <span>{uploadingIcon ? "..." : "Upload"}</span>
                    <input type="file" accept="image/*" onChange={handleIconUpload} style={{ display: "none" }} />
                  </label>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <select
                  value={status}
                  onChange={(e) => setStatus(Number(e.target.value))}
                  style={{ height: "34px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                >
                  <option value={1}>Status: Active (1)</option>
                  <option value={0}>Status: Inactive (0)</option>
                </select>
                <select
                  value={hide}
                  onChange={(e) => setHide(Number(e.target.value))}
                  style={{ height: "34px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                >
                  <option value={0}>Visible (0)</option>
                  <option value={1}>Hidden (1)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowHidden((p) => !p)}
                  style={{
                    height: "34px",
                    padding: "0 10px",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    background: showHidden ? "#eef2ff" : "#fff",
                    color: showHidden ? "#4338ca" : "#475569",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {showHidden ? "Showing Hidden" : "Show Hidden"}
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                style={{
                  height: "36px",
                  padding: "0 16px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#2563eb",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {editingId ? <CheckCircle2 size={15} /> : <Plus size={15} />}
                <span>{saving ? "Saving..." : editingId ? "Update Category" : "Add Category"}</span>
              </button>
            </div>
          </form>

          {/* Table */}
          <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
              <thead>
                <tr style={{ background: "#f1f5f9", color: "#475569", textAlign: "left" }}>
                  <th style={{ padding: "9px 12px" }}>ID</th>
                  <th style={{ padding: "9px 12px" }}>Order</th>
                  <th style={{ padding: "9px 12px" }}>Icon</th>
                  <th style={{ padding: "9px 12px" }}>Category Name</th>
                  <th style={{ padding: "9px 12px" }}>Grouped Courses</th>
                  <th style={{ padding: "9px 12px" }}>Status</th>
                  <th style={{ padding: "9px 12px" }}>Hide</th>
                  <th style={{ padding: "9px 12px", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                      Loading categories...
                    </td>
                  </tr>
                ) : categories.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                      No course categories yet. Add one above (e.g. NID grouping NID DAT, NID Mdes, NID Bdes).
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => {
                    const isActive = Number(cat.status) === 1;
                    const isHidden = Number(cat.hide) === 1;
                    const iconHref = cat.icon && (/^(https?:\/\/|\/uploads\/)/i.test(cat.icon)) ? resolveUploadUrl(cat.icon) : "";
                    return (
                      <tr key={cat.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "9px 12px", color: "#64748b", fontWeight: 600 }}>#{cat.id}</td>
                        <td style={{ padding: "9px 12px", fontWeight: 700 }}>{cat.sortorder}</td>
                        <td style={{ padding: "9px 12px" }}>
                          {iconHref ? (
                            <img src={iconHref} alt={cat.category_name} style={{ width: "28px", height: "28px", objectFit: "contain", borderRadius: "4px" }} />
                          ) : (
                            <span style={{ color: "#64748b", fontSize: "11.5px" }}>{cat.icon || "—"}</span>
                          )}
                        </td>
                        <td style={{ padding: "9px 12px" }}>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>{cat.category_name}</div>
                        </td>
                        <td style={{ padding: "9px 12px" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                            {(cat.linked_courses || []).length > 0 ? (
                              cat.linked_courses.map((lc) => (
                                <span
                                  key={lc.ID}
                                  style={{
                                    background: "#eff6ff",
                                    color: "#1d4ed8",
                                    border: "1px solid #bfdbfe",
                                    borderRadius: "10px",
                                    padding: "2px 8px",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {lc.coursename}
                                </span>
                              ))
                            ) : (
                              <span style={{ color: "#94a3b8" }}>None</span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: "9px 12px" }}>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(cat)}
                            style={{
                              border: "none",
                              borderRadius: "10px",
                              padding: "2px 8px",
                              fontSize: "11px",
                              fontWeight: 700,
                              cursor: "pointer",
                              background: isActive ? "#dcfce7" : "#fee2e2",
                              color: isActive ? "#15803d" : "#b91c1c",
                            }}
                          >
                            {isActive ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td style={{ padding: "9px 12px", color: "#475569", fontWeight: 600 }}>
                          {isHidden ? "Hidden (1)" : "Visible (0)"}
                        </td>
                        <td style={{ padding: "9px 12px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => handleEdit(cat)}
                              style={{ background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1d4ed8", borderRadius: "6px", padding: "4px 7px", cursor: "pointer" }}
                              title="Edit"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleHide(cat)}
                              style={{ background: "#f8fafc", border: "1px solid #cbd5e1", color: "#475569", borderRadius: "6px", padding: "4px 7px", cursor: "pointer" }}
                              title={isHidden ? "Unhide" : "Hide"}
                            >
                              {isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(cat)}
                              style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", borderRadius: "6px", padding: "4px 7px", cursor: "pointer" }}
                              title="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseCategoriesModal;
