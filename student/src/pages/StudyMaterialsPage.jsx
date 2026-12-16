import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import ViewOnlyMaterialModal from "../components/ViewOnlyMaterialModal";
import { BookOpen, Eye, FileText, Folder, Search, Users, Sparkles, Filter, X } from "lucide-react";

const StudyMaterialsPage = () => {
  const [materials, setMaterials] = useState([]);
  const [enrolledBatches, setEnrolledBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewingMaterial, setViewingMaterial] = useState(null);

  useEffect(() => {
    const fetchMaterials = async () => {
      try {
        setLoading(true);
        const res = await API.get("/materials");
        if (res.data.success) {
          setMaterials(res.data.materials || []);
          setEnrolledBatches(res.data.enrolledBatches || []);
        }
      } catch (err) {
        console.error("Materials load error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMaterials();
  }, []);

  const categories = ["all", ...new Set(materials.map((m) => m.category).filter(Boolean))];

  const filtered = materials.filter((m) => {
    // Search match
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = (m.title || "").toLowerCase().includes(q);
      const matchDesc = (m.description || "").toLowerCase().includes(q);
      const matchBatch = (m.batch_name || "").toLowerCase().includes(q);
      const matchCat = (m.category || "").toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchBatch && !matchCat) return false;
    }

    // Batch match (supports comma-separated multi-batch materials & "All Batches")
    if (selectedBatch !== "ALL") {
      const target = String(selectedBatch).toLowerCase().trim();
      const bNames = (m.batch_name || "")
        .split(",")
        .map((s) => s.toLowerCase().trim())
        .filter(Boolean);
      const bIds = (m.batch_id ? String(m.batch_id) : "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "0" && s !== "null");
      const isAllBatches =
        bIds.length === 0 &&
        (bNames.length === 0 || bNames.some((n) => ["all batches", "open to all", "all", "all enrolled batches"].includes(n)));
      const matchBatchId = bIds.includes(String(selectedBatch));
      const matchBatchName = bNames.includes(target);
      if (!isAllBatches && !matchBatchId && !matchBatchName) return false;
    }

    // Category match
    if (selectedCategory !== "all" && m.category !== selectedCategory) {
      return false;
    }

    return true;
  });

  return (
    <>
      <Header
        title="Study Materials & E-Library"
        subtitle="View official syllabus, books, lecture notes, and question sheets for your enrolled batch"
      />

      <div className="page-body">
 

        {/* Search & Filter Toolbar */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", flex: 1, minWidth: "280px" }}>
            {/* Search Input */}
            <div style={{ position: "relative", flex: 1, minWidth: "220px", maxWidth: "400px" }}>
              <Search size={15} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
              <input
                type="text"
                placeholder="Search notes by title or keyword..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 34px 9px 36px",
                  fontSize: "13px",
                  borderRadius: "8px",
                  outline: "none",
                  background: "var(--bg-input, #f8fafc)",
                  color: "var(--text-main, #2B2A28)",
                  border: "1px solid var(--border-input, #cbd5e1)",
                }}
              />
              {searchTerm && (
                <X
                  size={14}
                  style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", cursor: "pointer", color: "#94a3b8" }}
                  onClick={() => setSearchTerm("")}
                />
              )}
            </div>

            {/* Batch Filter (if student is enrolled in multiple batches) */}
            {enrolledBatches.length > 1 && (
              <select
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                className="btn btn-secondary"
                style={{ outline: "none", cursor: "pointer", fontSize: "12.5px" }}
              >
                <option value="ALL">All Enrolled Batches ({enrolledBatches.length})</option>
                {enrolledBatches.map((b) => (
                  <option key={b.batch_id || b.batch_name} value={b.batch_id || b.batch_name}>
                    {b.batch_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Category Filter Pills */}
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`btn ${selectedCategory === cat ? "btn-primary" : "btn-secondary"}`}
                style={{ textTransform: "capitalize", fontSize: "12px", padding: "6px 14px", borderRadius: "20px" }}
              >
                {cat === "all" ? "All Categories" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Materials Grid / States */}
        {loading ? (
          <div className="empty-box" style={{ padding: "40px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>
              Loading batch study materials...
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-box" style={{ padding: "50px 20px" }}>
            <BookOpen size={44} className="empty-icon" />
            <div className="empty-title">
              {enrolledBatches.length > 0
                ? "No Study Materials Uploaded for Your Batch Yet"
                : "No Enrolled Batch Found"}
            </div>
            <div className="empty-desc">
              {searchTerm || selectedCategory !== "all" || selectedBatch !== "ALL"
                ? "No study materials match your search or filter selection. Try clearing filters."
                : enrolledBatches.length > 0
                ? `You are enrolled in ${enrolledBatches.map((b) => b.batch_name).join(", ")}. Any study material, notes, and ebooks uploaded for your batch will appear here automatically.`
                : "Your student profile does not have an active batch enrollment. Please contact administration."}
            </div>
          </div>
        ) : (
          <div className="responsive-auto-grid">
            {filtered.map((mat) => (
              <div
                key={mat.id}
                className="card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  transition: "transform 0.2s, box-shadow 0.2s",
                }}
              >
                <div>
                  {/* Top Badges Row: Category + Price + Batch */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "6px" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span className="badge badge-secondary" style={{ fontSize: "11px", fontWeight: 700 }}>
                        {mat.category || "General"}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "10px",
                          background: Number(mat.price || 0) > 0 ? "#fff7ed" : "#ecfdf5",
                          color: Number(mat.price || 0) > 0 ? "#c2410c" : "#047857",
                          border: `1px solid ${Number(mat.price || 0) > 0 ? "#fed7aa" : "#a7f3d0"}`,
                        }}
                      >
                        {Number(mat.price || 0) > 0
                          ? `₹${Number.isInteger(Number(mat.price)) ? Number(mat.price) : Number(Number(mat.price).toFixed(2))}`
                          : "Free"}
                      </span>
                    </div>
                    {mat.batch_name && (() => {
                      const batchParts = String(mat.batch_name)
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const isWildcard = batchParts.some((b) =>
                        ["all batches", "open to all", "all", "all enrolled batches"].includes(b.toLowerCase())
                      );
                      const displayBatchLabel =
                        isWildcard || batchParts.length > 2
                          ? "All Batches"
                          : batchParts.join(", ");
                      return (
                        <span
                          title={mat.batch_name}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 700,
                            background: "rgba(237, 87, 26, 0.1)",
                            color: "#ED571A",
                            padding: "2px 8px",
                            borderRadius: "12px",
                            border: "1px solid rgba(237, 87, 26, 0.25)",
                          }}
                        >
                          <Users size={11} /> {displayBatchLabel}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Title */}
                  <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-main)", marginBottom: "8px", lineHeight: 1.4 }}>
                    {mat.title}
                  </h3>

                  {/* Description */}
                  {mat.description && (
                    <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginBottom: "16px", lineHeight: 1.5 }}>
                      {mat.description}
                    </p>
                  )}
                </div>

                {/* Bottom Footer: Meta + Download Button */}
                <div style={{ paddingTop: "14px", borderTop: "1px solid var(--border, #f1f5f9)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>
                      {mat.created_at ? new Date(mat.created_at).toLocaleDateString("en-IN") : ""}
                    </span>
                    {(mat.file_size || mat.file_type) && (
                      <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                        {mat.file_type || "PDF"} {mat.file_size ? `• ${mat.file_size}` : ""}
                      </span>
                    )}
                  </div>

                  {mat.file_url ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => setViewingMaterial(mat)}
                        className="btn btn-primary"
                        style={{ padding: "6px 14px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
                        title="View study material (view-only)"
                      >
                        <Eye size={14} />
                        <span>View</span>
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: "12px", color: "#94a3b8" }}>File unavailable</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {viewingMaterial && (
        <ViewOnlyMaterialModal
          material={viewingMaterial}
          onClose={() => setViewingMaterial(null)}
        />
      )}
    </>
  );
};

export default StudyMaterialsPage;
