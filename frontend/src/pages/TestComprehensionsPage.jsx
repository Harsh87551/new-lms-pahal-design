import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
<<<<<<< HEAD
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
=======
>>>>>>> 12d2b87 (update changes newer.)
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  X,
  FileQuestion,
  FileText,
  Check,
  CheckSquare,
  Square,
  Image as ImageIcon,
  Copy,
  ExternalLink,
  Layers,
  Filter,
  ChevronDown,
  Info,
  Eye,
  EyeOff,
} from "lucide-react";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import ImagePropertiesModal from "../components/ImagePropertiesModal";
import "./TestSeriesPage.css";

// Sanitizes rich HTML, ensures local relative upload URLs resolve, and constrains image sizes to compact reference dimensions
const sanitizeRichContent = (html) => {
  if (!html) return "";
  let content = String(html).replace(/(<\/(?:p|div|li|tr|h[1-6])>|<br\s*\/?>)\s*\n/gi, "$1");
  const backendBase =
    typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
      ? "http://localhost:5001"
      : "";
  if (backendBase) {
    content = content.replace(/src=["'](\/uploads\/[^"']+)["']/gi, `src="${backendBase}$1"`);
  }
  // Standardize all <img> tags to compact, professional dimensions matching AFA reference
  content = content.replace(/<img\b([^>]*)>/gi, (match, attrs) => {
    let cleanAttrs = attrs
      .replace(/style=["'][^"']*["']/gi, 'style="max-width:320px; max-height:220px; width:auto; height:auto; object-fit:contain; border-radius:6px; margin:6px 0; display:block; cursor:pointer;"')
      .replace(/\s+(?:width|height)=["']\d+["']/gi, "")
      .replace(/\/+$/, "")
      .trim();
    if (!cleanAttrs.includes('class=')) {
      cleanAttrs = `class="rich-content-display-img" ${cleanAttrs}`;
    }
    return `<img ${cleanAttrs} />`;
  });
  return content;
};

// Rich Toolbar Helper Component (Bold, Italic, Underline, Line Break, Para, List, Sub/Superscript, Math, Image, Align)
const RichToolbar = ({ onInsert, onInsertImage }) => {
  const mathSymbols = ["Ω", "Σ", "√", "π", "θ", "±", "÷", "×", "≤", "≥", "≠", "∞", "∫", "α", "β", "Δ"];

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "4px",
        padding: "6px 8px",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderBottom: "none",
        borderRadius: "6px 6px 0 0",
        fontSize: "12px",
      }}
    >
      <button
        type="button"
        title="Bold"
        onClick={() => onInsert("<b>", "</b>")}
        style={toolbarBtnStyle}
      >
        <strong>B</strong>
      </button>
      <button
        type="button"
        title="Italic"
        onClick={() => onInsert("<i>", "</i>")}
        style={toolbarBtnStyle}
      >
        <em>I</em>
      </button>
      <button
        type="button"
        title="Underline"
        onClick={() => onInsert("<u>", "</u>")}
        style={toolbarBtnStyle}
      >
        <span style={{ textDecoration: "underline" }}>U</span>
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Insert Line Break (<br/>)"
        onClick={() => onInsert("<br/>\n", "")}
        style={{ ...toolbarBtnStyle, fontWeight: 600, color: "#059669", background: "#f0fdf4" }}
      >
        ↵ Break
      </button>
      <button
        type="button"
        title="Paragraph (<p>...</p>)"
        onClick={() => onInsert("<p>", "</p>\n")}
        style={{ ...toolbarBtnStyle, fontWeight: 600, color: "#4f46e5", background: "#eef2ff" }}
      >
        ¶ Para
      </button>
      <button
        type="button"
        title="Bullet Item (•)"
        onClick={() => onInsert("• ", "")}
        style={{ ...toolbarBtnStyle, fontWeight: 700, color: "#d97706", background: "#fffbeb" }}
      >
        • List
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Superscript (e.g. x²)"
        onClick={() => onInsert("<sup>", "</sup>")}
        style={toolbarBtnStyle}
      >
        x²
      </button>
      <button
        type="button"
        title="Subscript (e.g. x₂)"
        onClick={() => onInsert("<sub>", "</sub>")}
        style={toolbarBtnStyle}
      >
        x₂
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Align Left"
        onClick={() => onInsert('<div style="text-align:left;">', "</div>\n")}
        style={toolbarBtnStyle}
      >
        ⇤
      </button>
      <button
        type="button"
        title="Align Center"
        onClick={() => onInsert('<div style="text-align:center;">', "</div>\n")}
        style={toolbarBtnStyle}
      >
        ≡
      </button>
      <button
        type="button"
        title="Align Right"
        onClick={() => onInsert('<div style="text-align:right;">', "</div>\n")}
        style={toolbarBtnStyle}
      >
        ⇥
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Insert Image URL"
        onClick={onInsertImage}
        style={{ ...toolbarBtnStyle, color: "#0284c7", fontWeight: 600 }}
      >
        <ImageIcon size={13} style={{ marginRight: "3px" }} /> Image
      </button>
      <span style={toolbarDividerStyle} />
      <div style={{ display: "inline-flex", gap: "2px", alignItems: "center" }}>
        {mathSymbols.slice(0, 10).map((sym) => (
          <button
            key={sym}
            type="button"
            title={`Insert ${sym}`}
            onClick={() => onInsert(sym, "")}
            style={{ ...toolbarBtnStyle, minWidth: "22px", padding: "2px 4px" }}
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
};

const toolbarBtnStyle = {
  background: "#ffffff",
  border: "1px solid #cbd5e1",
  borderRadius: "4px",
  padding: "3px 6px",
  fontSize: "12px",
  cursor: "pointer",
  color: "#334155",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  lineHeight: 1,
  transition: "all 0.15s ease",
};

const toolbarDividerStyle = {
  display: "inline-block",
  width: "1px",
  height: "16px",
  background: "#cbd5e1",
  margin: "0 4px",
};

// Rich Visual WYSIWYG Editor Field Component for Comprehension Passage
// Renders visual images, live formatting, and math formulas directly inside the editing box
const ComprehensionRichEditor = ({
  value,
  onChange,
  rows = 10,
  placeholder = "Type or paste comprehension text, reading passage, or directions here (supports HTML, images, and math)...",
  required = false,
  minHeight = "240px",
}) => {
  const contentRef = useRef(null);
  const textareaRef = useRef(null);
  const [showCodeView, setShowCodeView] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const isInternalChange = useRef(false);
  const savedRangeRef = useRef(null);

  // Sync external value to contentEditable innerHTML
  useEffect(() => {
    if (contentRef.current && !isInternalChange.current && !showCodeView) {
      const current = contentRef.current.innerHTML;
      const next = value || "";
      if (current !== next) {
        contentRef.current.innerHTML = next;
      }
    }
  }, [value, showCodeView]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && contentRef.current) {
      const range = sel.getRangeAt(0);
      if (contentRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  const restoreSelection = () => {
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const handleInput = () => {
    if (!contentRef.current) return;
    isInternalChange.current = true;
    const html = contentRef.current.innerHTML;
    onChange(html);
    setTimeout(() => {
      isInternalChange.current = false;
    }, 50);
  };

  const handleInsert = (openTag, closeTag = "") => {
    if (showCodeView) {
      const textarea = textareaRef.current;
      if (!textarea) {
        onChange((value || "") + openTag + closeTag);
        return;
      }
      const start = textarea.selectionStart ?? (value || "").length;
      const end = textarea.selectionEnd ?? (value || "").length;
      const prev = value || "";
      const selected = prev.substring(start, end);
      const replacement = openTag + selected + closeTag;
      const updated = prev.substring(0, start) + replacement + prev.substring(end);
      onChange(updated);
      setTimeout(() => {
        textarea.focus();
        const newCursor = start + openTag.length + selected.length + closeTag.length;
        textarea.setSelectionRange(newCursor, newCursor);
      }, 10);
      return;
    }

    if (contentRef.current) {
      contentRef.current.focus();
      restoreSelection();

      if (openTag === "<b>") {
        document.execCommand("bold", false, null);
      } else if (openTag === "<i>") {
        document.execCommand("italic", false, null);
      } else if (openTag === "<u>") {
        document.execCommand("underline", false, null);
      } else if (openTag === "<sub>") {
        document.execCommand("subscript", false, null);
      } else if (openTag === "<sup>") {
        document.execCommand("superscript", false, null);
      } else if (openTag === "<br/>\n" || openTag === "<br/>") {
        document.execCommand("insertHTML", false, "<br/>");
      } else if (openTag === "<p>") {
        document.execCommand("formatBlock", false, "<p>");
      } else if (openTag === "• ") {
        document.execCommand("insertUnorderedList", false, null);
      } else if (!closeTag) {
        document.execCommand("insertText", false, openTag);
      } else {
        document.execCommand("insertHTML", false, openTag + closeTag);
      }

      saveSelection();
      handleInput();
    }
  };

  const handleInsertImageHtml = (imgHtml) => {
    if (!showCodeView && contentRef.current) {
      contentRef.current.focus();
      restoreSelection();
      document.execCommand("insertHTML", false, imgHtml);
      saveSelection();
      handleInput();
    } else {
      const textarea = textareaRef.current;
      if (!textarea) {
        onChange((value || "") + imgHtml);
      } else {
        const start = textarea.selectionStart ?? (value || "").length;
        const prev = value || "";
        const updated = prev.substring(0, start) + imgHtml + prev.substring(start);
        onChange(updated);
      }
    }
    setShowImageModal(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "4px" }}>
        <button
          type="button"
          onClick={() => setShowCodeView((c) => !c)}
          style={{
            background: showCodeView ? "#e0e7ff" : "#f1f5f9",
            color: showCodeView ? "#4338ca" : "#64748b",
            border: "1px solid #cbd5e1",
            fontSize: "11px",
            cursor: "pointer",
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: "4px",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
          }}
          title={showCodeView ? "Switch to live visual editor" : "View raw HTML code"}
        >
          {showCodeView ? "✏️ Visual Editor" : "💻 HTML Code"}
        </button>
      </div>

      <RichToolbar
        onInsert={handleInsert}
        onInsertImage={() => {
          saveSelection();
          setShowImageModal(true);
        }}
      />

      {!showCodeView ? (
        <div
          ref={contentRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onBlur={() => {
            saveSelection();
            handleInput();
          }}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          data-placeholder={placeholder}
          className="rich-editable-box"
          style={{
            width: "100%",
            minHeight,
            boxSizing: "border-box",
          }}
        />
      ) : (
        <textarea
          ref={textareaRef}
          rows={rows}
          placeholder={placeholder}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          style={{
            width: "100%",
            minHeight,
            padding: "10px",
            borderRadius: "0 0 6px 6px",
            border: "1.5px solid #cbd5e1",
            fontSize: "13px",
            lineHeight: "1.6",
            fontFamily: "inherit",
            boxSizing: "border-box",
            resize: "vertical",
            whiteSpace: "pre-wrap",
          }}
        />
      )}

      {/* CKEditor-Style Image Properties Modal with File Upload */}
      <ImagePropertiesModal
        isOpen={showImageModal}
        onClose={() => setShowImageModal(false)}
        onInsertImage={handleInsertImageHtml}
      />
    </div>
  );
};

export const TestComprehensionsPage = () => {
  const navigate = useNavigate();
  const routeParams = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Selected test filter (from params e.g. /test-series/comprehensions/:testId or ?testId=5)
  const initialTestId =
    Number(routeParams.testId) ||
    Number(searchParams.get("testId")) ||
    Number(searchParams.get("test")) ||
    "all";

  const [activeTestFilter, setActiveTestFilter] = useState(initialTestId);
  const [tests, setTests] = useState([]);
  const [comprehensions, setComprehensions] = useState([]);
  const [stats, setStats] = useState({
    totalComprehensions: 0,
    activeComprehensions: 0,
    inactiveComprehensions: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Status filters
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [statusFilter, setStatusFilter] = useState("all");

  // Selection for batch actions
  const [selectedIds, setSelectedIds] = useState([]);

  // Modal State for Add / Edit Comprehension (matching PHP addcomprehension)
  const [showModal, setShowModal] = useState(false);
  const [editingComp, setEditingComp] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [formTestId, setFormTestId] = useState("");
<<<<<<< HEAD
=======
  const [formBeforeQ, setFormBeforeQ] = useState(1);
>>>>>>> 12d2b87 (update changes newer.)
  const [formTitle, setFormTitle] = useState("");
  const [formDetails, setFormDetails] = useState("");
  const [formStatus, setFormStatus] = useState("Active");
  const [showPreviewTab, setShowPreviewTab] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  // Fetch Comprehensions
  const fetchComprehensions = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await lmsAPI.getComprehensions({
          test_id: activeTestFilter === "all" ? undefined : activeTestFilter,
          search: debouncedSearch,
          status: statusFilter,
        });

        if (res.data?.success) {
          setComprehensions(res.data.comprehensions || []);
          if (res.data.stats) setStats(res.data.stats);
          if (res.data.tests) setTests(res.data.tests);
          if (isManual) {
            showToast("success", "Comprehensions refreshed successfully!");
          }
        }
      } catch (err) {
        console.error("Failed to load comprehensions:", err);
        showToast("error", "Failed to load comprehensions from server");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTestFilter, debouncedSearch, statusFilter]
  );

  useEffect(() => {
    fetchComprehensions();
  }, [fetchComprehensions]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingComp(null);
    const defaultTest = activeTestFilter !== "all" ? activeTestFilter : (tests.length > 0 ? tests[0].id : "");
    setFormTestId(defaultTest);
<<<<<<< HEAD
=======
    setFormBeforeQ(1);
>>>>>>> 12d2b87 (update changes newer.)
    setFormTitle("");
    setFormDetails("");
    setFormStatus("Active");
    setShowPreviewTab(false);
    setShowModal(true);
  };

  // Open Edit Modal
  const openEditModal = (comp) => {
    setEditingComp(comp);
    setFormTestId(comp.test_id);
<<<<<<< HEAD
=======
    setFormBeforeQ(comp.before_question || 1);
>>>>>>> 12d2b87 (update changes newer.)
    setFormTitle(comp.title || "");
    setFormDetails(comp.passage_text || "");
    setFormStatus(comp.status || "Active");
    setShowPreviewTab(false);
    setShowModal(true);
  };

  // Save / Update Comprehension
  const handleSaveComprehension = async (e, addAndCopy = false) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!formTestId) {
      showToast("error", "Please select a Test!");
      return;
    }
    if (!formTitle.trim()) {
      showToast("error", "Comprehension Title / Name is required!");
      return;
    }
    if (!formDetails.trim()) {
      showToast("error", "Passage text / content is required!");
      return;
    }

    const payload = {
      test_id: Number(formTestId),
<<<<<<< HEAD
      before_question: 1,
=======
      before_question: Number(formBeforeQ) || 1,
>>>>>>> 12d2b87 (update changes newer.)
      title: formTitle.trim(),
      passage_text: formDetails.trim(),
      status: formStatus,
    };

    setSubmitting(true);
    try {
      if (editingComp) {
        await lmsAPI.updateComprehension(editingComp.id, payload);
        showToast("success", `Comprehension #[CID : ${editingComp.id}] updated successfully!`);
        setShowModal(false);
      } else {
        const res = await lmsAPI.createComprehension(payload);
        showToast("success", "Comprehension added successfully!");

        if (addAndCopy) {
<<<<<<< HEAD
=======
          // Keep form open for next passage, increment before question or keep title pattern
          setFormBeforeQ((prev) => Number(prev) + 5);
>>>>>>> 12d2b87 (update changes newer.)
          setFormTitle("");
          setFormDetails("");
        } else {
          setShowModal(false);
        }
      }
      await fetchComprehensions();
    } catch (err) {
      console.error("Save comprehension error:", err);
      showToast("error", err.response?.data?.message || "Failed to save comprehension");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Single Comprehension
  const handleDelete = async (comp) => {
    const confirmed = await showConfirm(
      `Delete Comprehension [CID : ${comp.id}] "${comp.title}"?`,
      {
        title: "Delete Comprehension",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteComprehension(comp.id);
      showToast("success", `Comprehension [CID : ${comp.id}] deleted.`);
      await fetchComprehensions();
    } catch (err) {
      console.error("Delete error:", err);
      showToast("error", "Failed to delete comprehension");
    }
  };

  // Toggle Single Status (Active / Inactive)
  const handleToggleStatus = async (comp) => {
    const nextStatus = comp.status === "Active" ? "Inactive" : "Active";
    try {
      await lmsAPI.toggleComprehensionStatus(comp.id, nextStatus);
      setComprehensions((prev) =>
        prev.map((c) => (c.id === comp.id ? { ...c, status: nextStatus } : c))
      );
      showToast("success", `Comprehension [CID : ${comp.id}] marked as ${nextStatus}`);
      setStats((prev) => ({
        ...prev,
        activeComprehensions: nextStatus === "Active" ? prev.activeComprehensions + 1 : Math.max(0, prev.activeComprehensions - 1),
        inactiveComprehensions: nextStatus === "Inactive" ? prev.inactiveComprehensions + 1 : Math.max(0, prev.inactiveComprehensions - 1),
      }));
    } catch (err) {
      console.error("Toggle status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Batch Select / Deselect
  const handleSelectAll = () => {
    if (selectedIds.length === comprehensions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(comprehensions.map((c) => c.id));
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Batch Action Execution (matching PHP: action='Delete', action='ON', action='OFF')
  const handleBatchAction = async (action) => {
    if (selectedIds.length === 0) {
      showToast("error", "Please select at least one comprehension!");
      return;
    }

    if (action === "Delete") {
      const confirmed = await showConfirm(
        `Permanently delete ${selectedIds.length} selected comprehension(s)?`,
        {
          title: "Batch Delete Comprehensions",
          confirmButtonText: "Yes, Delete All",
          isDanger: true,
        }
      );
      if (!confirmed) return;
    }

    try {
      const res = await lmsAPI.batchComprehensionActions(action, selectedIds);
      showToast("success", res.data?.message || "Batch action executed successfully!");
      setSelectedIds([]);
      await fetchComprehensions();
    } catch (err) {
      console.error("Batch action error:", err);
      showToast("error", err.response?.data?.message || "Failed to execute batch action");
    }
  };

  return (
    <AdminLayout
      title="Reading Comprehensions"
      pageName="Comprehensions"
      icon={<BookOpen size={24} className="lead-page-title-icon" />}
      subtitle="Manage reading passages, instructions, and directions attached before mock test questions."
    >
      <div className="cv-modern-container" style={{ padding: "16px 24px" }}>
        {/* Toast Notification */}
        {toast && (
          <div className={`cv-toast cv-toast-${toast.type}`}>
            {toast.type === "success" ? (
              <CheckCircle2 size={18} className="cv-toast-icon" />
            ) : (
              <AlertCircle size={18} className="cv-toast-icon" />
            )}
            <span className="cv-toast-msg">{toast.message}</span>
            <button type="button" className="cv-toast-close" onClick={() => setToast(null)}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* 1. TOP BREADCRUMBS & NAVIGATION LINKS */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 0 14px 0",
            borderBottom: "1px solid #e2e8f0",
            marginBottom: "16px",
            fontSize: "13px",
          }}
        >
          {/* Left: Navigation back to Test Series */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              onClick={() => navigate("/test-series")}
              style={{
                background: "transparent",
                border: "none",
                color: "#1e293b",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "4px 8px",
                borderRadius: "6px",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#0284c7")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "#1e293b")}
            >
              <ChevronLeft size={16} /> Test Series Management &gt;
            </button>
            <span style={{ color: "#64748b", fontWeight: 600 }}>COMPREHENSIONS</span>
          </div>

          {/* Right: Quick Links to Question Bank & Test Series */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              onClick={() => navigate("/test-series/questions")}
              style={{
                background: "#eff6ff",
                color: "#2563eb",
                border: "1px solid #bfdbfe",
                borderRadius: "6px",
                padding: "4px 10px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              <FileQuestion size={13} /> + QUESTION BANK
            </button>
            <button
              type="button"
              onClick={() => fetchComprehensions(true)}
              style={{
                background: "#f8fafc",
                color: "#475569",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                padding: "4px 10px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
              title="Refresh List"
            >
              <RotateCw size={13} className={refreshing ? "spin-icon" : ""} /> Refresh
            </button>
          </div>
        </div>

        {/* 2. 3 MODERN KPI SUMMARY CARDS (Matching Screenshot 1) */}
        <div className="cv-kpi-grid" style={{ marginBottom: "18px" }}>
          {/* Card 1: Total Comprehensions (Blue) */}
          <div
            className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
            onClick={() => setStatusFilter("all")}
            role="button"
            tabIndex={0}
            title="View All Comprehensions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL COMPREHENSIONS</span>
              <span className="cv-kpi-chip cv-chip-blue">All Records</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{stats.totalComprehensions}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <BookOpen size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Active Comprehensions (Green) */}
          <div
            className={`cv-kpi-card cv-card-green ${statusFilter === "Active" ? "cv-card-selected-green" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Active" ? "all" : "Active"))}
            role="button"
            tabIndex={0}
            title="Filter Active Comprehensions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE COMPREHENSIONS</span>
              <span className="cv-kpi-chip cv-chip-green">Live in Tests</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{stats.activeComprehensions}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Inactive Comprehensions (Orange) */}
          <div
            className={`cv-kpi-card cv-card-purple ${statusFilter === "Inactive" ? "cv-card-selected-purple" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Inactive" ? "all" : "Inactive"))}
            role="button"
            tabIndex={0}
            title="Filter Inactive Comprehensions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE COMPREHENSIONS</span>
              <span className="cv-kpi-chip cv-chip-purple">Draft / Hidden</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">{stats.inactiveComprehensions}</div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <AlertCircle size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* 3. HEADER ACTION BAR: COMPREHENSIONS | + CREATE NEW COMPREHENSION | SEARCH */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            background: "#ffffff",
            padding: "14px 18px",
            borderRadius: "10px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
            marginBottom: "16px",
          }}
        >
          {/* Left Title & Create Buttons */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <h2
              style={{
                margin: 0,
                fontSize: "17px",
                fontWeight: 800,
                color: "#0f172a",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              COMPREHENSIONS
            </h2>

            {/* + CREATE NEW COMPREHENSION (Green Button matching Screenshot) */}
            <button
              type="button"
              onClick={openCreateModal}
              style={{
                background: "#16a34a",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.4px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 1px 2px rgba(22, 163, 74, 0.2)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#15803d")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "#16a34a")}
            >
              <Plus size={15} strokeWidth={2.5} /> CREATE NEW COMPREHENSION
            </button>
          </div>

          {/* Right Live Search */}
          <div style={{ position: "relative", minWidth: "240px" }}>
            <input
              type="text"
              placeholder="Search title, passage, directions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%",
                padding: "7px 32px 7px 12px",
                borderRadius: "6px",
                border: "1.5px solid #cbd5e1",
                fontSize: "13px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <Search
              size={14}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#94a3b8",
              }}
            />
          </div>
        </div>

        {/* 4. FILTER BAR: Select Test | Status | Search Button */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            background: "#ffffff",
            padding: "12px 18px",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
            marginBottom: "16px",
            flexWrap: "wrap",
          }}
        >
          {/* Select Test Dropdown */}
<<<<<<< HEAD
          <div style={{ minWidth: "250px" }}>
            <Select
              options={[
                { value: "all", label: "Select test (All Tests)" },
                ...tests.map((t) => ({
                  value: String(t.id),
                  label: `[${t.id}] ${t.test_name} (${t.course_name || "General"})`,
                })),
              ]}
              value={(() => {
                if (activeTestFilter === "all") {
                  return { value: "all", label: "Select test (All Tests)" };
                }
                const match = tests.find((t) => String(t.id) === String(activeTestFilter));
                return match
                  ? {
                      value: String(match.id),
                      label: `[${match.id}] ${match.test_name} (${match.course_name || "General"})`,
                    }
                  : { value: "all", label: "Select test (All Tests)" };
              })()}
              onChange={(opt) => setActiveTestFilter(opt?.value || "all")}
              isSearchable
              styles={standard38SelectStyles}
=======
          <div style={{ position: "relative", minWidth: "240px" }}>
            <select
              value={activeTestFilter}
              onChange={(e) => setActiveTestFilter(e.target.value)}
              style={{
                width: "100%",
                padding: "7px 30px 7px 12px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                fontSize: "13px",
                background: "#ffffff",
                cursor: "pointer",
                appearance: "none",
                fontWeight: 600,
                color: "#1e293b",
              }}
            >
              <option value="all">Select test (All Tests)</option>
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.id}] {t.test_name} ({t.course_name || "General"})
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                pointerEvents: "none",
                color: "#64748b",
              }}
>>>>>>> 12d2b87 (update changes newer.)
            />
          </div>

          {/* Status Dropdown */}
<<<<<<< HEAD
          <div style={{ minWidth: "155px" }}>
            <Select
              options={[
                { value: "all", label: "All Status" },
                { value: "Active", label: "Active Only" },
                { value: "Inactive", label: "Inactive Only" },
              ]}
              value={
                statusFilter === "Active"
                  ? { value: "Active", label: "Active Only" }
                  : statusFilter === "Inactive"
                    ? { value: "Inactive", label: "Inactive Only" }
                    : { value: "all", label: "All Status" }
              }
              onChange={(opt) => setStatusFilter(opt?.value || "all")}
              isSearchable={false}
              styles={standard38SelectStyles}
=======
          <div style={{ position: "relative", minWidth: "150px" }}>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                width: "100%",
                padding: "7px 30px 7px 12px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                fontSize: "13px",
                background: "#ffffff",
                cursor: "pointer",
                appearance: "none",
                fontWeight: 500,
              }}
            >
              <option value="all">All Status</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive Only</option>
            </select>
            <ChevronDown
              size={13}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                pointerEvents: "none",
                color: "#64748b",
              }}
>>>>>>> 12d2b87 (update changes newer.)
            />
          </div>

          {/* Search Action Button */}
          <button
            type="button"
            onClick={() => fetchComprehensions(true)}
            style={{
              background: "#0284c7",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              padding: "7px 16px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Search size={14} /> Search
          </button>

          {/* Reset Button */}
          <button
            type="button"
            onClick={() => {
              setActiveTestFilter("all");
              setSearch("");
              setStatusFilter("all");
            }}
            style={{
              background: "#f1f5f9",
              color: "#475569",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              padding: "7px 14px",
              fontSize: "13px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>

        {/* 5. BATCH ACTIONS TOOLBAR (Matching PHP: Delete, ON, OFF) */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 4px",
            fontSize: "13px",
            color: "#64748b",
            fontWeight: 500,
            marginBottom: "8px",
          }}
        >
          {/* Batch Actions when selected */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {selectedIds.length > 0 ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#eff6ff",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  border: "1px solid #bfdbfe",
                }}
              >
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#1d4ed8" }}>
                  {selectedIds.length} Selected
                </span>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button
                  type="button"
                  onClick={() => handleBatchAction("ON")}
                  style={{
                    background: "#22c55e",
                    color: "#fff",
                    border: "none",
                    borderRadius: "4px",
                    padding: "3px 8px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  title="Mark Active (ON)"
                >
                  Active (ON)
                </button>
                <button
                  type="button"
                  onClick={() => handleBatchAction("OFF")}
                  style={{
                    background: "#f97316",
                    color: "#fff",
                    border: "none",
                    borderRadius: "4px",
                    padding: "3px 8px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  title="Mark Inactive (OFF)"
                >
                  Inactive (OFF)
                </button>
                <button
                  type="button"
                  onClick={() => handleBatchAction("Delete")}
                  style={{
                    background: "#ef4444",
                    color: "#fff",
                    border: "none",
                    borderRadius: "4px",
                    padding: "3px 8px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  title="Delete Selected"
                >
                  Delete
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span
                  style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
                  onClick={() => setStatusFilter("Inactive")}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      background: "#ef4444",
                    }}
                  />
                  <span style={{ fontSize: "12px", color: "#475569" }}>
                    Inactive ({stats.inactiveComprehensions})
                  </span>
                </span>
                <span
                  style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
                  onClick={() => setStatusFilter("Active")}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      background: "#22c55e",
                    }}
                  />
                  <span style={{ fontSize: "12px", color: "#475569" }}>
                    Active ({stats.activeComprehensions})
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Record Count */}
          <div style={{ fontWeight: 600, color: "#334155" }}>
            Record = {comprehensions.length}
          </div>
        </div>

        {/* 6. COMPREHENSIONS TABLE (Matching Screenshot 1 Structure with Modern LMS Styling) */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
            marginBottom: "32px",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              fontSize: "13px",
            }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8fafc",
                  borderBottom: "1.5px solid #cbd5e1",
                  color: "#334155",
                  fontWeight: 700,
                  fontSize: "12px",
                  letterSpacing: "0.5px",
                }}
              >
                <th style={{ width: "70px", padding: "12px 14px", textAlign: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      checked={comprehensions.length > 0 && selectedIds.length === comprehensions.length}
                      onChange={handleSelectAll}
                      style={{ cursor: "pointer" }}
                      title="Select All"
                    />
                    <span>SN</span>
                  </div>
                </th>
                <th style={{ width: "120px", padding: "12px 14px", textAlign: "center" }}>STATUS</th>
                <th style={{ padding: "12px 16px" }}>COMPREHENSION DETAILS</th>
                <th style={{ width: "70px", padding: "12px 16px", textAlign: "center" }}>TQ</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                    <RotateCw size={24} className="spin-icon" style={{ marginBottom: "8px" }} />
                    <div>Loading reading comprehensions...</div>
                  </td>
                </tr>
              ) : comprehensions.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "50px 20px" }}>
                    <BookOpen size={44} style={{ color: "#94a3b8", marginBottom: "12px" }} />
                    <div style={{ fontSize: "16px", fontWeight: 600, color: "#1e293b", marginBottom: "4px" }}>
                      No comprehension passages found
                    </div>
                    <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px" }}>
                      Create reading passages to attach before questions for print, mock tests, and exams.
                    </div>
                    <button
                      type="button"
                      onClick={openCreateModal}
                      style={{
                        background: "#16a34a",
                        color: "#fff",
                        border: "none",
                        padding: "8px 18px",
                        borderRadius: "6px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      + Create New Comprehension
                    </button>
                  </td>
                </tr>
              ) : (
                comprehensions.map((comp, idx) => {
                  const isChecked = selectedIds.includes(comp.id);
                  const isActive = comp.status === "Active";

                  return (
                    <tr
                      key={comp.id}
                      style={{
                        borderBottom: "1px solid #e2e8f0",
                        background: isChecked ? "#f0fdf4" : idx % 2 === 0 ? "#ffffff" : "#fdfdfe",
                        transition: "background 0.15s ease",
                      }}
                    >
                      {/* Column 1: SN & Checkbox */}
                      <td
                        style={{
                          verticalAlign: "top",
                          padding: "16px 10px",
                          textAlign: "center",
                          borderRight: "1px solid #f1f5f9",
                        }}
                      >
                        <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
                          {idx + 1}
                        </div>
                        <div>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleSelect(comp.id)}
                            style={{ cursor: "pointer" }}
                          />
                        </div>
                      </td>

                      {/* Column 2: STATUS & [TEST_ID] */}
                      <td
                        style={{
                          verticalAlign: "top",
                          padding: "16px 10px",
                          textAlign: "center",
                          borderRight: "1px solid #f1f5f9",
                        }}
                      >
                        {/* Status Dot */}
                        <div style={{ marginBottom: "6px" }}>
                          <span
                            onClick={() => handleToggleStatus(comp)}
                            style={{
                              display: "inline-block",
                              width: "11px",
                              height: "11px",
                              borderRadius: "50%",
                              background: isActive ? "#22c55e" : "#ef4444",
                              cursor: "pointer",
                              boxShadow: isActive ? "0 0 5px #86efac" : "0 0 5px #fca5a5",
                            }}
                            title={`Click to mark ${isActive ? "Inactive" : "Active"}`}
                          />
                        </div>

                        {/* [Test ID: Test Name] pill */}
                        <div
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            color: "#475569",
                            background: "#f1f5f9",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            display: "inline-block",
                            maxWidth: "110px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={`Test #${comp.test_id}: ${comp.test_name || ""}`}
                        >
                          [{comp.test_id}] {comp.test_name || "Test"}
                        </div>
                      </td>

                      {/* Column 3: COMPREHENSION DETAILS */}
                      <td style={{ verticalAlign: "top", padding: "16px 20px" }}>
                        {/* Header: [CID : 330] Title (Questions 16 - 18) + Before Question badge + Edit pencil */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            marginBottom: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "13px",
                              fontWeight: 800,
                              color: "#0f172a",
                            }}
                          >
                            [CID : {comp.id}] {comp.title}
                          </span>

<<<<<<< HEAD
=======
                          {comp.before_question && (
                            <span
                              style={{
                                background: "#fef3c7",
                                color: "#b45309",
                                border: "1px solid #fde68a",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              Before Q. {comp.before_question}
                            </span>
                          )}

>>>>>>> 12d2b87 (update changes newer.)
                          {/* Inline Edit pencil */}
                          <button
                            type="button"
                            onClick={() => openEditModal(comp)}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#0284c7",
                              cursor: "pointer",
                              padding: "2px",
                              display: "inline-flex",
                              alignItems: "center",
                            }}
                            title="Edit this comprehension"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>

                        {/* Passage text / preview */}
                        <div
                          className="rich-content-display ts-comprehension-passage"
                          style={{
                            fontSize: "13px",
                            color: "#334155",
                            lineHeight: "1.6",
                            marginBottom: "10px",
                            maxHeight: "150px",
                            overflowY: "auto",
                            background: "#f8fafc",
                            padding: "10px 12px",
                            borderRadius: "6px",
                            border: "1px solid #e2e8f0",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            fontFamily: "inherit",
                          }}
                          dangerouslySetInnerHTML={{ __html: sanitizeRichContent(comp.passage_text) }}
                        />

                        {/* Quick Actions Row */}
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(comp)}
                            style={{
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              border: "1px solid #bfdbfe",
                              borderRadius: "4px",
                              padding: "3px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(comp)}
                            style={{
                              background: "#fef2f2",
                              color: "#b91c1c",
                              border: "1px solid #fecaca",
                              borderRadius: "4px",
                              padding: "3px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(comp)}
                            style={{
                              background: "#f8fafc",
                              color: isActive ? "#475569" : "#16a34a",
                              border: "1px solid #cbd5e1",
                              borderRadius: "4px",
                              padding: "3px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {isActive ? "Mark Inactive" : "Mark Active"}
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/test-series/questions/${comp.test_id}`)}
                            style={{
                              background: "#f0fdf4",
                              color: "#15803d",
                              border: "1px solid #bbf7d0",
                              borderRadius: "4px",
                              padding: "3px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title="Go to Question Bank for this Test"
                          >
                            <ExternalLink size={11} /> View Questions ({comp.tq || 0})
                          </button>
                        </div>
                      </td>

                      {/* Column 4: TQ (Total Questions linked to this comprehension) */}
                      <td
                        style={{
                          verticalAlign: "top",
                          padding: "16px 12px",
                          textAlign: "center",
                          borderLeft: "1px solid #f1f5f9",
                        }}
                      >
                        <div
                          style={{
                            border: "1.5px solid #cbd5e1",
                            borderRadius: "6px",
                            padding: "6px 8px",
                            fontSize: "13px",
                            fontWeight: 800,
                            color: comp.tq > 0 ? "#1d4ed8" : "#94a3b8",
                            background: comp.tq > 0 ? "#eff6ff" : "#f8fafc",
                            display: "inline-block",
                            minWidth: "36px",
                          }}
                          title={`${comp.tq || 0} questions linked to this passage`}
                        >
                          {comp.tq || 0}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ======================================================== */}
        {/* 7. ADD / EDIT COMPREHENSION MODAL (Matching addcomprehension.php) */}
        {/* ======================================================== */}
        {showModal && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(15, 23, 42, 0.65)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: "16px",
              backdropFilter: "blur(2px)",
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: "8px",
                width: "100%",
                maxWidth: "840px",
                maxHeight: "92vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.3)",
              }}
            >
              {/* Top Blue Header Banner */}
              <div
                style={{
                  background: "#0284c7",
                  color: "#ffffff",
                  padding: "12px 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: "15px", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                  <BookOpen size={17} />
                  <span>{editingComp ? "Update Comprehension" : "Add New Comprehension"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#ffffff",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form Body */}
              <form
                onSubmit={(e) => handleSaveComprehension(e, false)}
                style={{
                  overflowY: "auto",
                  padding: "18px 22px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                {/* Red guidance notice matching PHP: "Paste any content either in source click or use tools..." */}
                <div
                  style={{
                    textAlign: "center",
                    color: "#dc2626",
                    fontSize: "12px",
                    fontWeight: 700,
                    background: "#fef2f2",
                    border: "1px dashed #fca5a5",
                    padding: "6px 12px",
                    borderRadius: "6px",
                  }}
                >
                  Paste any passage content, directions, or use rich text tools to format and insert images.
                </div>

                {/* Field 1: Test : * (Matching Screenshot 2) */}
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", alignItems: "center", gap: "10px" }}>
                  <label style={{ textAlign: "right", fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                    Test : <span style={{ color: "#ef4444" }}>*</span>
                  </label>
<<<<<<< HEAD
                  <Select
                    options={[
                      { value: "", label: "Select Test" },
                      ...tests.map((t) => ({
                        value: String(t.id),
                        label: `[${t.id}] ${t.test_name} (${t.course_name || "General"})`,
                      })),
                    ]}
                    value={(() => {
                      const match = tests.find((t) => String(t.id) === String(formTestId));
                      return match
                        ? {
                            value: String(match.id),
                            label: `[${match.id}] ${match.test_name} (${match.course_name || "General"})`,
                          }
                        : { value: "", label: "Select Test" };
                    })()}
                    onChange={(opt) => setFormTestId(opt?.value || "")}
                    isSearchable
                    menuPortalTarget={document.body}
                    styles={{
                      ...standard38SelectStyles,
                      menuPortal: (base) => ({ ...base, zIndex: 10050 }),
=======
                  <select
                    value={formTestId}
                    onChange={(e) => setFormTestId(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      fontWeight: 600,
                      background: "#ffffff",
                      boxSizing: "border-box",
                    }}
                  >
                    <option value="">Select Test</option>
                    {tests.map((t) => (
                      <option key={t.id} value={t.id}>
                        [{t.id}] {t.test_name} ({t.course_name || "General"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Field 2: Before Question : * (Matching Screenshot 2) */}
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", alignItems: "center", gap: "10px" }}>
                  <label style={{ textAlign: "right", fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                    Before Question : <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Before which question for print / display (e.g. 16)"
                    value={formBeforeQ}
                    onChange={(e) => setFormBeforeQ(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      boxSizing: "border-box",
>>>>>>> 12d2b87 (update changes newer.)
                    }}
                  />
                </div>

<<<<<<< HEAD
                {/* Field 2: Title : * (Matching Screenshot 2) */}
=======
                {/* Field 3: Title : * (Matching Screenshot 2) */}
>>>>>>> 12d2b87 (update changes newer.)
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", alignItems: "center", gap: "10px" }}>
                  <label style={{ textAlign: "right", fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                    Title : <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Comprehension Name.. (e.g. Questions 16 - 18 or Passage 1)"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      fontWeight: 600,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                {/* Field 4: Comprehension : * (Rich Editor matching Screenshot 2) */}
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", alignItems: "flex-start", gap: "10px" }}>
                  <div style={{ textAlign: "right", paddingTop: "8px" }}>
                    <label style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                      Comprehension : <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <div style={{ marginTop: "12px" }}>
                      <button
                        type="button"
                        onClick={() => setShowPreviewTab(!showPreviewTab)}
                        style={{
                          background: showPreviewTab ? "#0284c7" : "#f1f5f9",
                          color: showPreviewTab ? "#fff" : "#475569",
                          border: "1px solid #cbd5e1",
                          borderRadius: "4px",
                          padding: "4px 8px",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        {showPreviewTab ? <EyeOff size={11} /> : <Eye size={11} />}
                        {showPreviewTab ? "Edit Passage" : "Live Preview"}
                      </button>
                    </div>
                  </div>

                  <div>
                    {!showPreviewTab ? (
                      <ComprehensionRichEditor
                        value={formDetails}
                        onChange={setFormDetails}
                        required
                        minHeight="240px"
                      />
                    ) : (
                      <div
                        style={{
                          minHeight: "240px",
                          padding: "14px",
                          borderRadius: "6px",
                          border: "1.5px solid #cbd5e1",
                          background: "#f8fafc",
                          fontSize: "13px",
                          lineHeight: "1.6",
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                          fontFamily: "inherit",
                        }}
                        dangerouslySetInnerHTML={{ __html: sanitizeRichContent(formDetails) || "<i>Nothing to preview yet.</i>" }}
                      />
                    )}
                  </div>
                </div>

                {/* Field 5: Status */}
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", alignItems: "center", gap: "10px" }}>
                  <label style={{ textAlign: "right", fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                    Status :
                  </label>
                  <div style={{ display: "flex", gap: "16px" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="compStatus"
                        value="Active"
                        checked={formStatus === "Active"}
                        onChange={() => setFormStatus("Active")}
                      />
                      <span style={{ color: "#16a34a", fontWeight: 600 }}>Active</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="compStatus"
                        value="Inactive"
                        checked={formStatus === "Inactive"}
                        onChange={() => setFormStatus("Inactive")}
                      />
                      <span style={{ color: "#dc2626", fontWeight: 600 }}>Inactive</span>
                    </label>
                  </div>
                </div>

                {/* Bottom Action Buttons (Matching PHP: [Update Comprhension] & [Update & Copy Comprhension]) */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: "12px",
                    paddingTop: "14px",
                    borderTop: "1px solid #e2e8f0",
                    marginTop: "8px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      background: "#f1f5f9",
                      color: "#475569",
                      border: "1px solid #cbd5e1",
                      borderRadius: "6px",
                      padding: "8px 16px",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>

                  {/* Primary Save Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      background: "#0284c7",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "6px",
                      padding: "8px 20px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: submitting ? "not-allowed" : "pointer",
                      boxShadow: "0 1px 2px rgba(2, 132, 199, 0.2)",
                    }}
                  >
                    {submitting ? "Saving..." : editingComp ? "Update Comprehension" : "Add Comprehension"}
                  </button>

                  {/* Save & Copy Button (matching PHP Update & Copy Comprhension) */}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => handleSaveComprehension(e, true)}
                    style={{
                      background: "#0369a1",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "6px",
                      padding: "8px 20px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: submitting ? "not-allowed" : "pointer",
                      boxShadow: "0 1px 2px rgba(3, 105, 161, 0.2)",
                    }}
                    title="Saves this comprehension and keeps the form open ready for the next passage"
                  >
                    {editingComp ? "Update & Copy Comprehension" : "Add & Copy Comprehension"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default TestComprehensionsPage;
