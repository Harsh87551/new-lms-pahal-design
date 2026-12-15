import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  BookOpen,
  ChevronLeft,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  FileQuestion,
  Check,
  Save,
  ArrowUp,
  ArrowDown,
  Filter,
  CheckSquare,
  Square,
  Image as ImageIcon,
  Copy,
  FileSpreadsheet,
  FileText,
  Printer,
  HelpCircle,
  Sparkles,
  Layers,
  ChevronDown,
  Info,
  Upload,
} from "lucide-react";
import * as XLSX from "xlsx";
import { extractXlsxImagesByRow } from "../utils/xlsxImageExtractor";
import { lmsAPI, resolveRichMediaUrls } from "../services/api";
import {
  openOfflineQuestionPaperPrint,
  downloadOfflineQuestionPaperWord,
} from "../utils/offlinePaperPrinter";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import ImagePropertiesModal from "../components/ImagePropertiesModal";
import "./TestSeriesPage.css";

// Sanitizes rich HTML, ensures local relative upload URLs resolve, and constrains image sizes to compact reference dimensions
const sanitizeRichContent = (html) => {
  if (!html) return "";
  let content = String(html).replace(/(<\/(?:p|div|li|tr|h[1-6])>|<br\s*\/?>)\s*\n/gi, "$1");
  content = resolveRichMediaUrls(content);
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
const RichToolbar = ({ onInsert, onInsertImage, compact = false }) => {
  const mathSymbols = ["Ω", "Σ", "√", "π", "θ", "±", "÷", "×", "≤", "≥", "≠", "∞", "∫", "α", "β", "Δ"];

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: compact ? "2px" : "4px",
        padding: compact ? "4px 6px" : "6px 8px",
        background: "#f8fafc",
        border: "1px solid #cbd5e1",
        borderBottom: "none",
        borderRadius: "6px 6px 0 0",
        fontSize: compact ? "11px" : "12px",
      }}
    >
      <button
        type="button"
        title="Bold"
        onClick={() => onInsert("<b>", "</b>")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        <strong>B</strong>
      </button>
      <button
        type="button"
        title="Italic"
        onClick={() => onInsert("<i>", "</i>")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        <em>I</em>
      </button>
      <button
        type="button"
        title="Underline"
        onClick={() => onInsert("<u>", "</u>")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        <span style={{ textDecoration: "underline" }}>U</span>
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Insert Line Break (<br/>)"
        onClick={() => onInsert("<br/>\n", "")}
        style={{ ...toolbarBtnStyle, fontWeight: 600, color: "#059669", background: "#f0fdf4", padding: compact ? "2px 5px" : "3px 6px" }}
      >
        ↵ Break
      </button>
      <button
        type="button"
        title="Paragraph (<p>...</p>)"
        onClick={() => onInsert("<p>", "</p>\n")}
        style={{ ...toolbarBtnStyle, fontWeight: 600, color: "#4f46e5", background: "#eef2ff", padding: compact ? "2px 5px" : "3px 6px" }}
      >
        ¶ Para
      </button>
      <button
        type="button"
        title="Bullet Item (•)"
        onClick={() => onInsert("• ", "")}
        style={{ ...toolbarBtnStyle, fontWeight: 700, color: "#d97706", background: "#fffbeb", padding: compact ? "2px 5px" : "3px 6px" }}
      >
        • List
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Superscript (e.g. x²)"
        onClick={() => onInsert("<sup>", "</sup>")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        x²
      </button>
      <button
        type="button"
        title="Subscript (e.g. x₂)"
        onClick={() => onInsert("<sub>", "</sub>")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        x₂
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Align Left"
        onClick={() => onInsert('<div style="text-align:left;">', "</div>\n")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        ⇤
      </button>
      <button
        type="button"
        title="Align Center"
        onClick={() => onInsert('<div style="text-align:center;">', "</div>\n")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        ≡
      </button>
      <button
        type="button"
        title="Align Right"
        onClick={() => onInsert('<div style="text-align:right;">', "</div>\n")}
        style={{ ...toolbarBtnStyle, padding: compact ? "2px 5px" : "3px 6px" }}
      >
        ⇥
      </button>
      <span style={toolbarDividerStyle} />
      <button
        type="button"
        title="Insert Image URL"
        onClick={onInsertImage}
        style={{ ...toolbarBtnStyle, color: "#0284c7", fontWeight: 600, padding: compact ? "2px 6px" : "3px 6px" }}
      >
        <ImageIcon size={compact ? 11 : 13} style={{ marginRight: "3px" }} /> Image
      </button>
      <span style={toolbarDividerStyle} />
      <div style={{ display: "inline-flex", gap: "2px", alignItems: "center" }}>
        {(compact ? mathSymbols.slice(0, 8) : mathSymbols.slice(0, 12)).map((sym) => (
          <button
            key={sym}
            type="button"
            title={`Insert ${sym}`}
            onClick={() => onInsert(sym, "")}
            style={{ ...toolbarBtnStyle, minWidth: compact ? "18px" : "22px", padding: "2px 3px", fontSize: compact ? "11px" : "12px" }}
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
};

// Rich Visual WYSIWYG Editor Field Component for Question, Options A-E, and Explanation
// Renders visual images, live formatting, and math formulas directly inside the editing box
const RichEditorField = ({
  label,
  value,
  onChange,
  rows = 3,
  placeholder = "",
  required = false,
  compact = false,
  minHeight = "75px",
}) => {
  const contentRef = useRef(null);
  const textareaRef = useRef(null);
  const [showCodeView, setShowCodeView] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const isInternalChange = useRef(false);
  const savedRangeRef = useRef(null);

  // Sync external value to contentEditable innerHTML (resolving /uploads and stale localhost ports)
  useEffect(() => {
    if (contentRef.current && !isInternalChange.current && !showCodeView) {
      const current = contentRef.current.innerHTML;
      const next = resolveRichMediaUrls(value || "");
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
      } else if (openTag === "<li>") {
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
    const resolvedHtml = resolveRichMediaUrls(imgHtml);
    if (!showCodeView && contentRef.current) {
      contentRef.current.focus();
      restoreSelection();
      document.execCommand("insertHTML", false, resolvedHtml);
      saveSelection();
      handleInput();
    } else {
      const textarea = textareaRef.current;
      if (!textarea) {
        onChange((value || "") + resolvedHtml);
      } else {
        const start = textarea.selectionStart ?? (value || "").length;
        const prev = value || "";
        const updated = prev.substring(0, start) + resolvedHtml + prev.substring(start);
        onChange(updated);
      }
    }
    setShowImageModal(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {label && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
          <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
            {label} {required && <span style={{ color: "#ef4444" }}>*</span>}
          </label>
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
      )}

      <RichToolbar
        onInsert={handleInsert}
        onInsertImage={() => {
          saveSelection();
          setShowImageModal(true);
        }}
        compact={compact}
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
            padding: "8px 10px",
            borderRadius: "0 0 6px 6px",
            border: "1px solid #cbd5e1",
            fontSize: "13px",
            lineHeight: "1.5",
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

export const TestQuestionBankPage = () => {
  const navigate = useNavigate();
  const routeParams = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Test ID from route or query params (e.g. ?testId=5 or route /test-series/questions/:testId)
  const initialTestId =
    Number(routeParams.testId) ||
    Number(searchParams.get("testId")) ||
    Number(searchParams.get("id")) ||
    null;

  const [activeTestId, setActiveTestId] = useState(initialTestId);
  const [tests, setTests] = useState([]);
  const [selectedTestObj, setSelectedTestObj] = useState(null);
  const [sections, setSections] = useState([]);
  const [comprehensions, setComprehensions] = useState([]);

  // Question List State
  const [questions, setQuestions] = useState([]);
  const [qbStats, setQbStats] = useState({
    totalQuestions: 0,
    activeQuestions: 0,
    inactiveQuestions: 0,
    mcqCount: 0,
    msqCount: 0,
    intCount: 0,
    oneWordCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters (Matching Screenshot 1)
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [sectionFilter, setSectionFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Selection for batch actions
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);

  // Modal State for Add / Edit Question (Matching Screenshots 2, 3, 4, 5)
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Question Form Fields
  // Types: 'MCQ', 'MSQ', 'INTEGER', 'ONE_WORD'
  const [formQType, setFormQType] = useState("MCQ");
  const [formSectionId, setFormSectionId] = useState("");
  const [formComprehensionId, setFormComprehensionId] = useState("");
  const [formQNumber, setFormQNumber] = useState(1);
  const [formQText, setFormQText] = useState("");
  const [formOptA, setFormOptA] = useState("");
  const [formOptB, setFormOptB] = useState("");
  const [formOptC, setFormOptC] = useState("");
  const [formOptD, setFormOptD] = useState("");
  const [formOptE, setFormOptE] = useState("");

  // Correct Answer States
  const [formCorrectAnswerMCQ, setFormCorrectAnswerMCQ] = useState("A"); // 'A' | 'B' | 'C' | 'D' | 'E'
  const [formCorrectAnswerMSQ, setFormCorrectAnswerMSQ] = useState(["A"]); // ['A', 'C']
  const [formCorrectAnswerInteger, setFormCorrectAnswerInteger] = useState("");
  const [formAnswerRangeMin, setFormAnswerRangeMin] = useState("");
  const [formAnswerRangeMax, setFormAnswerRangeMax] = useState("");
  const [formCorrectAnswerOneWord, setFormCorrectAnswerOneWord] = useState("");

  const [formQExplanation, setFormQExplanation] = useState("");
  const [formQMarks, setFormQMarks] = useState(1.0);
  const [formQNegative, setFormQNegative] = useState(0.0);
  const [formSubpartsCount, setFormSubpartsCount] = useState(1);
  const [formSubpartLabels, setFormSubpartLabels] = useState(["Sub-part 1"]);
  const [formQStatus, setFormQStatus] = useState("Active");

  // Comprehensions Modal State
  const [showComprehensionModal, setShowComprehensionModal] = useState(false);
  const [newCompTitle, setNewCompTitle] = useState("");
  const [newCompPassage, setNewCompPassage] = useState("");
  const [savingComp, setSavingComp] = useState(false);

  // Import Questions Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMode, setImportMode] = useState("file"); // "file" | "bank"
  const [importFileRows, setImportFileRows] = useState([]);
  const [importFileName, setImportFileName] = useState("");
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const debouncedBankSearch = useDebounce(bankSearch, 250);
  const [bankTypeFilter, setBankTypeFilter] = useState("all");
  const [selectedBankIds, setSelectedBankIds] = useState([]);
  const [importCourses, setImportCourses] = useState([]);
  const [importCourseId, setImportCourseId] = useState("");
  const [importTargetTestId, setImportTargetTestId] = useState("");
  const [importTargetSections, setImportTargetSections] = useState([]);
  const [importTargetSectionId, setImportTargetSectionId] = useState("");
  const [importing, setImporting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  // Helper to insert tags into active textarea
  const insertFormatting = (setter, getter, openTag, closeTag) => {
    setter(getter + openTag + (closeTag ? " " + closeTag : ""));
  };

  const promptForImage = (setter, getter) => {
    const url = window.prompt("Enter image URL or path (e.g., https://... or /uploads/image.png):");
    if (url && url.trim()) {
      setter(
        getter +
        `\n<div style="text-align:center; margin:8px 0;"><img src="${url.trim()}" alt="Question Image" style="max-width:100%; max-height:360px; border-radius:6px; box-shadow:0 1px 3px rgba(0,0,0,0.1);" /></div>\n`
      );
    }
  };

  // 1. Fetch questions, sections, comprehensions for active test
  const fetchQuestionsData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await lmsAPI.getTestQuestions(activeTestId || 0, {
          search: debouncedSearch,
          status: statusFilter,
          section_id: sectionFilter,
          question_type: typeFilter,
        });

        if (res.data?.success) {
          setQuestions(res.data.questions || []);
          if (res.data.stats) setQbStats(res.data.stats);
          if (res.data.tests) setTests(res.data.tests);
          if (res.data.test) setSelectedTestObj(res.data.test);
          if (res.data.sections) setSections(res.data.sections);
          if (res.data.comprehensions) setComprehensions(res.data.comprehensions);

          // Auto-select test if none selected yet
          if (!activeTestId && res.data.tests && res.data.tests.length > 0) {
            const firstTest = res.data.tests[0];
            setActiveTestId(firstTest.id);
            setSelectedTestObj(firstTest);
          }

          if (isManual) {
            showToast("success", "Question bank updated successfully!");
          }
        }
      } catch (err) {
        console.error("Failed to load questions:", err);
        showToast("error", "Failed to load questions from server");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTestId, debouncedSearch, statusFilter, sectionFilter, typeFilter]
  );

  useEffect(() => {
    fetchQuestionsData();
  }, [fetchQuestionsData]);

  // Handle Switch Test via Header Dropdown
  const handleSwitchTest = (newId) => {
    const numId = Number(newId);
    if (!numId) return;
    setActiveTestId(numId);
    setQuestions([]);
    setSelectedQuestionIds([]);
    setSectionFilter("all");
    setSearchParams({ testId: newId });
    const match = tests.find((t) => t.id === numId);
    if (match) setSelectedTestObj(match);
  };

  const sectionQuestionCounts = useMemo(() => {
    const counts = {};
    (questions || []).forEach((q) => {
      const sid = String(q.section_id || "");
      if (sid) counts[sid] = (counts[sid] || 0) + 1;
    });
    return counts;
  }, [questions]);

  const isCreativeSectionObj = (sec) => {
    if (!sec) return false;
    const st = String(sec.section_type || "").trim().toLowerCase();
    if (st === "creative") return true;
    if (st === "non-creative") return false;
    const sName = String(sec.section_name || "").trim().toLowerCase();
    return sName.includes("creative") && !sName.includes("non");
  };

  // When section changes in modal, auto-update marks, negative marks & default question type
  const handleFormSectionChange = (secId) => {
    setFormSectionId(secId);
    const sec = sections.find((s) => Number(s.id) === Number(secId));
    if (sec) {
      const isNonCreativeTest = selectedTestObj && Number(selectedTestObj.test_type) === 0;
      const isCreativeSec = !isNonCreativeTest && isCreativeSectionObj(sec);
      setFormQMarks(Number(sec.marks_per_q || 1.0));
      setFormQNegative(isCreativeSec ? 0.0 : Number(sec.negative_marks_per_q || 0.0));
      if (isCreativeSec) {
        setFormQType("CREATIVE");
      } else if (formQType === "CREATIVE") {
        setFormQType("MCQ");
      }
    }
  };

  // Open Create Question Modal
  const openCreateQuestionModal = () => {
    if (
      sections.length > 0 &&
      sections.every((s) => (sectionQuestionCounts[String(s.id)] || 0) >= Number(s.total_q || 0))
    ) {
      showToast(
        "error",
        "All sections have reached their Total Q limit. Increase Total Q in Test Series to add more questions."
      );
      return;
    }

    setEditingQuestion(null);

    // Default to filtered section (if it has capacity) or first section with remaining capacity
    const filteredSec =
      sectionFilter !== "all" ? sections.find((s) => String(s.id) === String(sectionFilter)) : null;
    const filteredHasRoom =
      filteredSec && (sectionQuestionCounts[String(filteredSec.id)] || 0) < Number(filteredSec.total_q || 0);
    const firstAvailableSec = sections.find(
      (s) => (sectionQuestionCounts[String(s.id)] || 0) < Number(s.total_q || 0)
    );
    const defaultSec =
      (filteredHasRoom ? filteredSec : null) ||
      firstAvailableSec ||
      (sections.length > 0 ? sections[0] : null);
    const defSecId = defaultSec ? defaultSec.id : "";
    const isCreativeDefault =
      isCreativeSectionObj(defaultSec) || Number(selectedTestObj?.test_type) === 1;

    setFormQType(isCreativeDefault ? "CREATIVE" : "MCQ");
    setFormSectionId(defSecId);
    setFormQMarks(defaultSec ? Number(defaultSec.marks_per_q || 1.0) : 1.0);
    setFormQNegative(
      isCreativeDefault ? 0.0 : defaultSec ? Number(defaultSec.negative_marks_per_q || 0.0) : 0.0
    );

    setFormComprehensionId("");
    setFormQNumber(questions.length + 1);
    setFormQText("");
    setFormOptA("");
    setFormOptB("");
    setFormOptC("");
    setFormOptD("");
    setFormOptE("");
    setFormCorrectAnswerMCQ("A");
    setFormCorrectAnswerMSQ(["A"]);
    setFormCorrectAnswerInteger("");
    setFormAnswerRangeMin("");
    setFormAnswerRangeMax("");
    setFormCorrectAnswerOneWord("");
    setFormQExplanation("");
    setFormSubpartsCount(1);
    setFormSubpartLabels(["Sub-part 1"]);
    setFormQStatus("Active");
    setShowQuestionModal(true);
  };

  // Open Edit Question Modal
  const openEditQuestionModal = (q) => {
    setEditingQuestion(q);
    const qType = q.question_type || "MCQ";
    setFormQType(qType);
    setFormSectionId(q.section_id || (sections.length > 0 ? sections[0].id : ""));
    setFormComprehensionId(q.comprehension_id || "");
    setFormQNumber(q.question_number || 1);
    setFormQText(q.question_text || "");
    setFormOptA(q.option_a || "");
    setFormOptB(q.option_b || "");
    setFormOptC(q.option_c || "");
    setFormOptD(q.option_d || "");
    setFormOptE(q.option_e || "");

    if (qType === "MCQ") {
      setFormCorrectAnswerMCQ(String(q.correct_answer || "A").trim().toUpperCase());
    } else if (qType === "MSQ") {
      const arr = String(q.correct_answer || "A")
        .split(",")
        .map((s) => s.trim().toUpperCase());
      setFormCorrectAnswerMSQ(arr.length > 0 ? arr : ["A"]);
    } else if (qType === "INTEGER") {
      setFormCorrectAnswerInteger(q.correct_answer !== null ? String(q.correct_answer) : "");
      setFormAnswerRangeMin(q.answer_range_min !== null ? String(q.answer_range_min) : "");
      setFormAnswerRangeMax(q.answer_range_max !== null ? String(q.answer_range_max) : "");
    } else if (qType === "ONE_WORD") {
      setFormCorrectAnswerOneWord(String(q.correct_answer || ""));
    }

    setFormQExplanation(q.explanation || "");
    setFormQMarks(q.marks !== undefined && q.marks !== null ? Number(q.marks) : 1.0);
    setFormQNegative(q.negative_marks !== undefined && q.negative_marks !== null ? Number(q.negative_marks) : 0.0);
    const spCount = Math.min(Math.max(Number(q.subparts_count) || 1, 1), 20);
    let spLabels = [];
    if (q.subparts_json) {
      try {
        const parsed = JSON.parse(q.subparts_json);
        if (Array.isArray(parsed)) spLabels = parsed.map(String);
      } catch (_) { }
    }
    while (spLabels.length < spCount) {
      spLabels.push(`Sub-part ${spLabels.length + 1}`);
    }
    setFormSubpartsCount(spCount);
    setFormSubpartLabels(spLabels.slice(0, spCount));
    setFormQStatus(q.status || "Active");
    setShowQuestionModal(true);
  };

  // Toggle MSQ Option Checkbox
  const toggleMSQOption = (opt) => {
    setFormCorrectAnswerMSQ((prev) =>
      prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt].sort()
    );
  };

  // Save / Update Question
  const handleSaveQuestion = async (e, addAndCopy = false) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!formQText.trim()) {
      showToast("error", "Question statement is required!");
      return;
    }

    if (!formSectionId) {
      showToast("error", "Please select a Section for this question!");
      return;
    }

    const targetSec = sections.find((s) => String(s.id) === String(formSectionId));
    const isMovingSection = editingQuestion && String(editingQuestion.section_id) !== String(formSectionId);
    if (targetSec && (!editingQuestion || isMovingSection)) {
      const maxAllowed = Number(targetSec.total_q || 0);
      const currentCount = sectionQuestionCounts[String(formSectionId)] || 0;
      if (currentCount >= maxAllowed) {
        showToast(
          "error",
          maxAllowed <= 0
            ? `Section "${targetSec.section_name}" has Total Q set to 0. Update Total Q in Test Series first.`
            : `Section "${targetSec.section_name}" limit reached (${currentCount}/${maxAllowed} questions). Cannot add more.`
        );
        return;
      }
    }

    // Determine correct answer string based on question type
    let finalCorrectAnswer = "";
    if (formQType === "MCQ") {
      finalCorrectAnswer = formCorrectAnswerMCQ;
    } else if (formQType === "MSQ") {
      if (formCorrectAnswerMSQ.length === 0) {
        showToast("error", "Please select at least one correct option for MSQ!");
        return;
      }
      finalCorrectAnswer = formCorrectAnswerMSQ.join(",");
    } else if (formQType === "INTEGER") {
      finalCorrectAnswer = formCorrectAnswerInteger.trim();
      if (!finalCorrectAnswer && !formAnswerRangeMin) {
        showToast("error", "Please enter the numeric answer or acceptable range!");
        return;
      }
      if (!finalCorrectAnswer && formAnswerRangeMin) {
        finalCorrectAnswer = formAnswerRangeMin;
      }
    } else if (formQType === "ONE_WORD") {
      finalCorrectAnswer = formCorrectAnswerOneWord.trim();
      if (!finalCorrectAnswer) {
        showToast("error", "Please enter the one word / short answer!");
        return;
      }
    } else if (formQType === "CREATIVE") {
      finalCorrectAnswer = "";
    }

    const cleanSubpartsCount = Math.min(Math.max(Number(formSubpartsCount) || 1, 1), 20);
    const cleanSubpartLabels = Array.from({ length: cleanSubpartsCount }, (_, idx) =>
      String(formSubpartLabels[idx] || `Sub-part ${idx + 1}`).trim()
    );

    const payload = {
      test_id: activeTestId,
      section_id: Number(formSectionId),
      comprehension_id: formComprehensionId ? Number(formComprehensionId) : null,
      question_number: Number(formQNumber) || 1,
      question_type: formQType,
      question_text: formQText.trim(),
      option_a: formQType === "MCQ" || formQType === "MSQ" ? formOptA.trim() : null,
      option_b: formQType === "MCQ" || formQType === "MSQ" ? formOptB.trim() : null,
      option_c: formQType === "MCQ" || formQType === "MSQ" ? formOptC.trim() : null,
      option_d: formQType === "MCQ" || formQType === "MSQ" ? formOptD.trim() : null,
      option_e: formQType === "MCQ" || formQType === "MSQ" ? formOptE.trim() : null,
      correct_answer: finalCorrectAnswer,
      answer_range_min: formQType === "INTEGER" && formAnswerRangeMin !== "" ? Number(formAnswerRangeMin) : null,
      answer_range_max: formQType === "INTEGER" && formAnswerRangeMax !== "" ? Number(formAnswerRangeMax) : null,
      subparts_count: 1,
      subparts_json: null,
      explanation: formQExplanation.trim() || null,
      marks: Number(formQMarks) || 1.0,
      negative_marks: Number(formQNegative) || 0.0,
      status: formQStatus,
    };

    setSubmitting(true);
    try {
      if (editingQuestion) {
        await lmsAPI.updateTestQuestion(editingQuestion.id, payload);
        showToast("success", `Question #${editingQuestion.id} updated successfully!`);
        setShowQuestionModal(false);
      } else {
        await lmsAPI.createTestQuestion(activeTestId, payload);
        showToast("success", "New question added to Question Bank!");

        if (addAndCopy) {
          const maxAllowed = Number(targetSec?.total_q || 0);
          const nextCount = (sectionQuestionCounts[String(formSectionId)] || 0) + 1;
          if (targetSec && nextCount >= maxAllowed) {
            setShowQuestionModal(false);
            showToast(
              "info",
              `Section "${targetSec.section_name}" is now full (${nextCount}/${maxAllowed} questions).`
            );
          } else {
            // Keep modal open, increment question number, clear text
            setFormQNumber((prev) => Number(prev) + 1);
            setFormQText("");
            setFormOptA("");
            setFormOptB("");
            setFormOptC("");
            setFormOptD("");
            setFormOptE("");
            setFormQExplanation("");
            setFormCorrectAnswerInteger("");
            setFormCorrectAnswerOneWord("");
            // Keep section & question type intact for fast batch creation!
          }
        } else {
          setShowQuestionModal(false);
        }
      }
      await fetchQuestionsData();
    } catch (err) {
      console.error("Save question error:", err);
      showToast("error", err.response?.data?.message || "Failed to save question");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Question
  const handleDeleteQuestion = async (q) => {
    const confirmed = await showConfirm(
      `Delete Question #${q.question_number || q.id} from this test?`,
      {
        title: "Delete Question",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteTestQuestion(q.id);
      setSelectedQuestionIds((prev) => prev.filter((id) => id !== q.id));
      showToast("success", `Question #${q.question_number || q.id} deleted successfully.`);
      await fetchQuestionsData();
    } catch (err) {
      console.error("Delete question error:", err);
      showToast("error", err?.response?.data?.message || "Failed to delete question");
    }
  };

  // Bulk Delete Selected Questions
  const handleBulkDeleteQuestions = async () => {
    if (selectedQuestionIds.length === 0) return;
    const count = selectedQuestionIds.length;
    const confirmed = await showConfirm(
      `Delete ${count} selected question${count > 1 ? "s" : ""} from this test? This action cannot be undone.`,
      {
        title: "Bulk Delete Questions",
        confirmButtonText: `Yes, Delete (${count})`,
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      const res = await lmsAPI.bulkDeleteTestQuestions(selectedQuestionIds);
      setSelectedQuestionIds([]);
      showToast("success", res?.data?.message || `${count} question(s) deleted successfully.`);
      await fetchQuestionsData();
    } catch (err) {
      console.error("Bulk delete questions error:", err);
      showToast("error", err?.response?.data?.message || "Failed to delete selected questions");
    }
  };

  // Toggle Question Active / Inactive
  const handleToggleQuestionStatus = async (q) => {
    const nextStatus = q.status === "Active" ? "Inactive" : "Active";
    try {
      await lmsAPI.toggleTestQuestionStatus(q.id, nextStatus);
      setQuestions((prev) =>
        prev.map((item) => (item.id === q.id ? { ...item, status: nextStatus } : item))
      );
      showToast("success", `Question #${q.id} is now ${nextStatus}`);
      setQbStats((prev) => ({
        ...prev,
        activeQuestions: nextStatus === "Active" ? prev.activeQuestions + 1 : Math.max(0, prev.activeQuestions - 1),
        inactiveQuestions: nextStatus === "Inactive" ? prev.inactiveQuestions + 1 : Math.max(0, prev.inactiveQuestions - 1),
      }));
    } catch (err) {
      console.error("Toggle question status error:", err);
      showToast("error", "Failed to update question status");
    }
  };

  // Select / Deselect All Questions
  const handleSelectAll = () => {
    if (selectedQuestionIds.length === questions.length) {
      setSelectedQuestionIds([]);
    } else {
      setSelectedQuestionIds(questions.map((q) => q.id));
    }
  };

  const handleToggleSelectQuestion = (id) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Add Comprehension
  const handleAddComprehension = async (e) => {
    e.preventDefault();
    if (!newCompTitle.trim() || !newCompPassage.trim()) {
      showToast("error", "Title and passage text are required");
      return;
    }
    setSavingComp(true);
    try {
      const res = await lmsAPI.createTestComprehension(activeTestId, {
        title: newCompTitle.trim(),
        passage_text: newCompPassage.trim(),
      });
      if (res.data?.success) {
        showToast("success", "Comprehension passage added!");
        setNewCompTitle("");
        setNewCompPassage("");
        await fetchQuestionsData();
      }
    } catch (err) {
      console.error("Add comprehension error:", err);
      showToast("error", "Failed to add comprehension");
    } finally {
      setSavingComp(false);
    }
  };

  // Delete Comprehension
  const handleDeleteComprehension = async (compId) => {
    try {
      await lmsAPI.deleteTestComprehension(compId);
      showToast("success", "Comprehension passage removed");
      await fetchQuestionsData();
    } catch (err) {
      console.error("Delete comprehension error:", err);
      showToast("error", "Failed to delete comprehension");
    }
  };

  // Load LMS courses (`course_new`) for the Import Modal course selector
  useEffect(() => {
    const loadImportCourses = async () => {
      try {
        const res = await lmsAPI.getCourses();
        if (res.data?.success && Array.isArray(res.data.courses)) {
          setImportCourses(res.data.courses);
        }
      } catch (err) {
        console.warn("Could not load LMS courses for import modal:", err);
      }
    };
    loadImportCourses();
  }, []);

  // Tests filtered by selected Import Course
  const importFilteredTests = useMemo(() => {
    if (!importCourseId) return [];
    const selectedCourseObj = importCourses.find((c) => String(c.ID) === String(importCourseId));
    const selectedCourseName = String(selectedCourseObj?.coursename || "").trim().toLowerCase();
    return tests.filter((t) => {
      if (t.course_id && String(t.course_id) === String(importCourseId)) return true;
      if (selectedCourseName && String(t.course_name || "").trim().toLowerCase() === selectedCourseName) {
        return true;
      }
      return false;
    });
  }, [tests, importCourseId, importCourses]);

  // Fetch Available Questions for Import Modal
  const fetchBankQuestions = useCallback(async () => {
    if (!showImportModal) return;
    setBankLoading(true);
    try {
      const res = await lmsAPI.getAvailableQuestionBank({
        current_test_id: importTargetTestId || activeTestId,
        search: debouncedBankSearch,
        question_type: bankTypeFilter,
      });
      if (res.data?.success && Array.isArray(res.data.questions)) {
        setBankQuestions(res.data.questions);
      }
    } catch (err) {
      console.error("Failed to fetch question bank:", err);
      showToast("error", "Failed to load question bank");
    } finally {
      setBankLoading(false);
    }
  }, [showImportModal, importTargetTestId, activeTestId, debouncedBankSearch, bankTypeFilter]);

  useEffect(() => {
    if (searchParams.get("import") === "1") {
      setImportMode("file");
      setImportCourseId("");
      setImportTargetTestId("");
      setImportTargetSections([]);
      setImportTargetSectionId("");
      setShowImportModal(true);
    }
  }, [searchParams]);

  // Pre-fill Course & Test when opening Import Modal directly from a specific Test's Question Bank (not ?import=1)
  useEffect(() => {
    if (!showImportModal) return;
    if (searchParams.get("import") === "1") return;
    if (!importCourseId && selectedTestObj) {
      const matchedCourse = importCourses.find(
        (c) =>
          (selectedTestObj.course_id && String(c.ID) === String(selectedTestObj.course_id)) ||
          String(c.coursename || "").trim().toLowerCase() ===
          String(selectedTestObj.course_name || selectedTestObj.full_course_name || "").trim().toLowerCase()
      );
      if (matchedCourse) {
        setImportCourseId(String(matchedCourse.ID));
      }
      if (selectedTestObj.id) {
        setImportTargetTestId(String(selectedTestObj.id));
      }
    }
  }, [showImportModal, searchParams, selectedTestObj, importCourses, importCourseId]);

  // Load sections whenever importTargetTestId changes
  useEffect(() => {
    if (!showImportModal) return;
    if (!importTargetTestId) {
      setImportTargetSections([]);
      setImportTargetSectionId("");
      return;
    }
    if (String(importTargetTestId) === String(activeTestId) && sections.length > 0) {
      setImportTargetSections(sections);
      setImportTargetSectionId(String(sections[0].id));
      return;
    }
    let cancelled = false;
    const loadTargetSections = async () => {
      try {
        const res = await lmsAPI.getTestQuestions(importTargetTestId);
        if (!cancelled && res.data?.success) {
          const secs = res.data.sections || [];
          setImportTargetSections(secs);
          setImportTargetSectionId(secs.length > 0 ? String(secs[0].id) : "");
        }
      } catch (err) {
        if (!cancelled) {
          setImportTargetSections([]);
          setImportTargetSectionId("");
        }
      }
    };
    loadTargetSections();
    return () => {
      cancelled = true;
    };
  }, [showImportModal, importTargetTestId, activeTestId, sections]);

  useEffect(() => {
    if (showImportModal) {
      fetchBankQuestions();
    }
  }, [showImportModal, fetchBankQuestions]);

  // Parse Excel / CSV question file (MCQ, MSQ, Integer, One Word)
  const normalizeImportQuestionType = (raw) => {
    const t = String(raw || "MCQ").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (t === "CREATIVE" || t === "SUBJECTIVE" || t === "DRAWING" || t === "SKETCHING" || t === "CAT") return "CREATIVE";
    if (t === "MSQ" || t === "MULTIPLESELECT" || t === "MULTI" || t === "MULTISELECT") return "MSQ";
    if (t === "TRUEFALSE" || t === "TF" || t === "BOOLEAN") return "TRUE_FALSE";
    if (t === "INTEGER" || t === "INT" || t === "NAT" || t === "NUMERIC" || t === "NUMERICAL") return "INTEGER";
    if (t === "SHORTANSWER" || t === "SHORT") return "SHORT_ANSWER";
    if (t === "LONGDESCRIPTIVE" || t === "LONG" || t === "DESCRIPTIVE") return "LONG_DESCRIPTIVE";
    if (t === "ONEWORD" || t === "TEXT" || t === "WORD") return "ONE_WORD";
    return "MCQ";
  };

  const handleParseQuestionFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const arrayBuf = evt.target.result;
        const data = new Uint8Array(arrayBuf);
        const wb = XLSX.read(data, { type: "array" });
        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          showToast("error", "Uploaded spreadsheet contains no sheets.");
          return;
        }
        const ws = wb.Sheets[wb.SheetNames[0]];
        const grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false });
        if (!grid || grid.length === 0) {
          showToast("error", "Uploaded file contains no question rows.");
          return;
        }

        const range = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]) : { s: { r: 0, c: 0 } };
        const headerGridIdx = grid.findIndex((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== ""));
        if (headerGridIdx === -1 || headerGridIdx >= grid.length - 1) {
          showToast("error", "Uploaded file contains no question rows.");
          return;
        }

        const headers = (grid[headerGridIdx] || []).map((h) => String(h ?? "").trim());
        const normalizedHeaders = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));

        let rowImages = new Map();
        try {
          rowImages = await extractXlsxImagesByRow(arrayBuf, 0);
        } catch (imgErr) {
          console.warn("Could not extract embedded Excel images:", imgErr);
        }

        const resolveOptionColKey = (normKey) => {
          if (normKey === "optiona" || normKey === "a" || normKey === "opt1" || normKey === "option1" || normKey === "option1a" || normKey === "opt1a") return "option_a";
          if (normKey === "optionb" || normKey === "b" || normKey === "opt2" || normKey === "option2" || normKey === "option2b" || normKey === "opt2b") return "option_b";
          if (normKey === "optionc" || normKey === "c" || normKey === "opt3" || normKey === "option3" || normKey === "option3c" || normKey === "opt3c") return "option_c";
          if (normKey === "optiond" || normKey === "d" || normKey === "opt4" || normKey === "option4" || normKey === "option4d" || normKey === "opt4d") return "option_d";
          if (normKey === "optione" || normKey === "e" || normKey === "opt5" || normKey === "option5" || normKey === "option5e" || normKey === "opt5e") return "option_e";
          return null;
        };

        const resolveAutoSectionName = (rawTypeStr, normType, sectionsList) => {
          if (!Array.isArray(sectionsList) || sectionsList.length === 0) return "";
          const rawLower = String(rawTypeStr || "").trim().toLowerCase();
          const normLower = String(normType || "").trim().toLowerCase();
          const candidates = new Set([rawLower, normLower].filter(Boolean));
          if (normLower === "integer" || rawLower.includes("nat") || rawLower.includes("num")) {
            candidates.add("nat");
            candidates.add("integer");
            candidates.add("numerical");
          }
          if (normLower === "msq") candidates.add("msq");
          if (normLower === "mcq") candidates.add("mcq");
          if (normLower === "one_word") {
            candidates.add("one word");
            candidates.add("one_word");
          }
          if (normLower === "true_false") {
            candidates.add("true/false");
            candidates.add("true false");
          }
          if (normLower === "creative") {
            candidates.add("creative");
            candidates.add("cat");
          }

          // 1. Exact section_name match
          for (const sec of sectionsList) {
            const sName = String(sec.section_name || "").trim().toLowerCase();
            if (sName && candidates.has(sName)) return sec.section_name;
          }
          // 2. Word-boundary match (e.g., "Part A - NAT", "Section 2 (MSQ)")
          for (const sec of sectionsList) {
            const sName = String(sec.section_name || "").trim().toLowerCase();
            for (const cand of candidates) {
              const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(sName)) {
                return sec.section_name;
              }
            }
          }
          return "";
        };

        let lastFullPassage = "";
        const parsed = [];
        for (let gridIdx = headerGridIdx + 1; gridIdx < grid.length; gridIdx += 1) {
          const rowArr = Array.isArray(grid[gridIdx]) ? grid[gridIdx] : [];
          const excelRow = range.s.r + gridIdx;
          const imgsForRow = rowImages.get(excelRow) || [];
          const hasText = rowArr.some((v) => String(v ?? "").trim() !== "");
          if (!hasText && imgsForRow.length === 0) continue;

          let rawTypeVal = "";
          let passageVal = "";
          const item = {
            _rowId: parsed.length + 1,
            question_type: "MCQ",
            question_text: "",
            question_images: [],
            option_a: "",
            option_b: "",
            option_c: "",
            option_d: "",
            option_e: "",
            option_a_image: "",
            option_b_image: "",
            option_c_image: "",
            option_d_image: "",
            option_e_image: "",
            correct_answer: "",
            answer_range_min: "",
            answer_range_max: "",
            marks: "",
            negative_marks: "",
            explanation: "",
            section_name: "",
          };

          headers.forEach((_, colIdx) => {
            const k = normalizedHeaders[colIdx] || "";
            if (!k) return;
            const v = String(rowArr[colIdx] ?? "").trim();
            const optKey = resolveOptionColKey(k);
            if (k === "qno" || k === "sno" || k === "srno" || k === "no") {
              // Row number column - ignore
            } else if (k === "type" || k.includes("questiontype") || k === "qtype") {
              rawTypeVal = v;
              item.question_type = normalizeImportQuestionType(v);
            } else if (k === "passage" || k === "comprehension") {
              passageVal = v;
            } else if (k === "question" || k === "questiontext" || k === "stem") {
              item.question_text = v;
            } else if (
              k === "questionfigure" ||
              k === "questionimage" ||
              k === "figure" ||
              k === "image" ||
              k === "diagram" ||
              k === "imageurl" ||
              k === "qimage" ||
              k === "qfigure"
            ) {
              if (v && (/^(https?:\/\/|\/uploads\/|data:image\/)/i.test(v))) {
                item.question_images.push(v);
              }
            } else if (optKey) {
              item[optKey] = v;
            } else if (k === "marks" || k === "mark" || k === "positivemarks" || k === "markscorrect") {
              const numMatch = v.replace(/\u2212/g, "-").match(/[-+]?\d+(?:\.\d+)?/);
              if (numMatch) item.marks = String(Math.abs(Number(numMatch[0])));
            } else if (k.includes("neg") || k === "markswrong" || k === "wrongmarks") {
              const numMatch = v.replace(/\u2212/g, "-").match(/[-+]?\d+(?:\.\d+)?/);
              if (numMatch) item.negative_marks = String(Math.abs(Number(numMatch[0])));
            } else if (k.includes("correct") || k === "answer" || k === "ans" || k === "key") {
              item.correct_answer = v;
            } else if (k.includes("rangemin") || k === "min") {
              item.answer_range_min = v;
            } else if (k.includes("rangemax") || k === "max") {
              item.answer_range_max = v;
            } else if (k.includes("explanation") || k.includes("solution")) {
              item.explanation = v;
            } else if (k.includes("section")) {
              item.section_name = v;
            }
          });

          // Attach embedded Excel images by column (Option column vs Question Figure/Question)
          for (const imgObj of imgsForRow) {
            const relColIdx = imgObj.col - range.s.c;
            const colNormKey = normalizedHeaders[relColIdx] || "";
            const optKey = resolveOptionColKey(colNormKey);
            if (optKey && !item[`${optKey}_image`]) {
              item[`${optKey}_image`] = imgObj.dataUrl;
            } else if (colNormKey.includes("option") && colNormKey.includes("a") && !item.option_a_image) {
              item.option_a_image = imgObj.dataUrl;
            } else if (colNormKey.includes("option") && colNormKey.includes("b") && !item.option_b_image) {
              item.option_b_image = imgObj.dataUrl;
            } else if (colNormKey.includes("option") && colNormKey.includes("c") && !item.option_c_image) {
              item.option_c_image = imgObj.dataUrl;
            } else if (colNormKey.includes("option") && colNormKey.includes("d") && !item.option_d_image) {
              item.option_d_image = imgObj.dataUrl;
            } else if (colNormKey.includes("option") && colNormKey.includes("e") && !item.option_e_image) {
              item.option_e_image = imgObj.dataUrl;
            } else {
              item.question_images.push(imgObj.dataUrl);
            }
          }

          if (passageVal) {
            const isShortRef = /^passage\s*\(/i.test(passageVal) && passageVal.length < 40;
            const effectivePassage = isShortRef && lastFullPassage ? lastFullPassage : passageVal;
            if (!isShortRef) lastFullPassage = passageVal;
            if (effectivePassage && item.question_text) {
              item.question_text = `Passage:\n${effectivePassage}\n\n${item.question_text}`;
            }
          }

          if (!item.section_name) {
            const autoSec = resolveAutoSectionName(rawTypeVal, item.question_type, importTargetSections);
            if (autoSec) item.section_name = autoSec;
          }

          if (item.question_type === "MSQ" && item.correct_answer) {
            item.correct_answer = item.correct_answer
              .split(/[,;/\s]+/)
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean)
              .join(",");
          } else if (item.question_type === "MCQ" && item.correct_answer) {
            const trimmedAns = item.correct_answer.trim().toUpperCase();
            const leadMatch = trimmedAns.match(/^([A-E])(?:\s*\(.*\))?$/);
            item.correct_answer = leadMatch ? leadMatch[1] : trimmedAns;
          } else if (item.question_type === "TRUE_FALSE" && item.correct_answer) {
            const tf = item.correct_answer.trim().toUpperCase();
            if (tf === "T" || tf === "TRUE" || tf === "YES" || tf === "1") item.correct_answer = "True";
            else if (tf === "F" || tf === "FALSE" || tf === "NO" || tf === "0") item.correct_answer = "False";
          }

          const optValues = {
            A: item.option_a || item.option_a_image,
            B: item.option_b || item.option_b_image,
            C: item.option_c || item.option_c_image,
            D: item.option_d || item.option_d_image,
            E: item.option_e || item.option_e_image,
          };

          let errorReason = "";
          let missingAnswer = false;
          const selectedImportTest = tests.find((t) => String(t.id) === String(importTargetTestId));
          const isNonCreativeImport = selectedImportTest && Number(selectedImportTest.test_type) === 0;

          if (!item.question_text && item.question_images.length === 0) {
            errorReason = "Missing Question";
          } else if (isNonCreativeImport && item.question_type === "CREATIVE") {
            errorReason = "Creative questions not allowed in Non-Creative test";
          } else if (item.question_type === "MCQ") {
            if (!optValues.A || !optValues.B) {
              errorReason = "Need at least Option A & B";
            } else if (!item.correct_answer) {
              missingAnswer = true;
            } else if (!["A", "B", "C", "D", "E"].includes(item.correct_answer)) {
              errorReason = "Correct Answer must be A, B, C, D, or E";
            } else if (!optValues[item.correct_answer]) {
              errorReason = `Option ${item.correct_answer} is empty`;
            }
          } else if (item.question_type === "MSQ") {
            const keys = item.correct_answer ? item.correct_answer.split(",").filter(Boolean) : [];
            if (!optValues.A || !optValues.B) {
              errorReason = "Need at least Option A & B";
            } else if (keys.length === 0) {
              missingAnswer = true;
            } else if (keys.some((k) => !["A", "B", "C", "D", "E"].includes(k) || !optValues[k])) {
              errorReason = "Correct Answer references an empty/invalid option";
            }
          } else if (item.question_type === "TRUE_FALSE") {
            if (!item.correct_answer) {
              missingAnswer = true;
            } else if (!["True", "False"].includes(item.correct_answer)) {
              errorReason = "Correct Answer must be True or False";
            }
          } else if (item.question_type === "INTEGER") {
            const hasAns = item.correct_answer !== "" && !Number.isNaN(Number(item.correct_answer));
            const hasRange =
              item.answer_range_min !== "" &&
              item.answer_range_max !== "" &&
              !Number.isNaN(Number(item.answer_range_min)) &&
              !Number.isNaN(Number(item.answer_range_max)) &&
              Number(item.answer_range_min) <= Number(item.answer_range_max);
            if (item.correct_answer === "" && item.answer_range_min === "" && item.answer_range_max === "") {
              missingAnswer = true;
            } else if (!hasAns && !hasRange) {
              errorReason = "Need valid numeric Answer or Range Min <= Max";
            }
          } else if (item.question_type === "ONE_WORD") {
            if (!item.correct_answer) missingAnswer = true;
          }

          if (!errorReason && item.marks !== "" && (Number.isNaN(Number(item.marks)) || Number(item.marks) < 0)) {
            errorReason = "Marks must be a valid number >= 0";
          }
          if (
            !errorReason &&
            item.negative_marks !== "" &&
            (Number.isNaN(Number(item.negative_marks)) || Number(item.negative_marks) < 0)
          ) {
            errorReason = "Negative Marks must be >= 0";
          }

          parsed.push({ ...item, _isValid: !errorReason, _missingAnswer: missingAnswer, _errorReason: errorReason });
        }

        if (parsed.length === 0) {
          showToast("error", "Uploaded file contains no question rows.");
          return;
        }

        setImportFileName(file.name);
        setImportFileRows(parsed);
      } catch (err) {
        console.error("Question file parse error:", err);
        showToast("error", "Failed to parse file. Upload a valid .xlsx, .xls, or .csv file.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleTriggerQuestionFilePicker = () => {
    if (!importCourseId) {
      showToast("error", "Please select a Course first before uploading a file!");
      return;
    }
    if (!importTargetTestId) {
      showToast("error", "Please select a Target Test for this course!");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.xls,.csv";
    input.onchange = (e) => {
      const f = e.target?.files?.[0];
      if (f) handleParseQuestionFile(f);
    };
    input.click();
  };

  const handleDownloadQuestionTemplate = () => {
    const selectedTestObj = tests.find((x) => String(x.id) === String(importTargetTestId));
    const selectedSecObj = importTargetSections.find(
      (s) => String(s.id) === String(importTargetSectionId)
    );
    const defaultSectionName = selectedSecObj?.section_name || "";
    const isCreativeTestType = Number(selectedTestObj?.test_type) === 1;

    const buildNonCreativeSamples = (secName, marksVal, negVal) => [
      {
        "Question Type": "MCQ",
        "Section": secName,
        "Question": "Which colour scheme uses opposite colours on the colour wheel?",
        "Option A": "Monochromatic",
        "Option B": "Analogous",
        "Option C": "Complementary",
        "Option D": "Triadic",
        "Option E": "",
        "Correct Answer": "C",
        "Range Min": "",
        "Range Max": "",
        "Marks": marksVal,
        "Negative Marks": negVal,
        "Explanation": "Complementary colours sit directly opposite each other on the colour wheel.",
      },
      {
        "Question Type": "MSQ",
        "Section": secName,
        "Question": "Which of the following are warm colours?",
        "Option A": "Red",
        "Option B": "Blue",
        "Option C": "Orange",
        "Option D": "Yellow",
        "Option E": "",
        "Correct Answer": "A,C,D",
        "Range Min": "",
        "Range Max": "",
        "Marks": marksVal,
        "Negative Marks": negVal,
        "Explanation": "Red, Orange, and Yellow are warm colours.",
      },
      {
        "Question Type": "TRUE_FALSE",
        "Section": secName,
        "Question": "Perspective drawing with two vanishing points is called two-point perspective.",
        "Option A": "",
        "Option B": "",
        "Option C": "",
        "Option D": "",
        "Option E": "",
        "Correct Answer": "True",
        "Range Min": "",
        "Range Max": "",
        "Marks": marksVal,
        "Negative Marks": negVal,
        "Explanation": "Two-point perspective uses two vanishing points on the horizon line.",
      },
      {
        "Question Type": "INTEGER",
        "Section": secName,
        "Question": "How many faces does a regular cube have?",
        "Option A": "",
        "Option B": "",
        "Option C": "",
        "Option D": "",
        "Option E": "",
        "Correct Answer": "6",
        "Range Min": "6",
        "Range Max": "6",
        "Marks": marksVal,
        "Negative Marks": 0,
        "Explanation": "A cube has 6 square faces.",
      },
      {
        "Question Type": "ONE_WORD",
        "Section": secName,
        "Question": "Name the famous museum in Paris that houses the Mona Lisa.",
        "Option A": "",
        "Option B": "",
        "Option C": "",
        "Option D": "",
        "Option E": "",
        "Correct Answer": "Louvre",
        "Range Min": "",
        "Range Max": "",
        "Marks": marksVal,
        "Negative Marks": 0,
        "Explanation": "The Mona Lisa is displayed at the Louvre Museum.",
      },
    ];

    const buildCreativeSample = (secName, marksVal) => [
      {
        "Question Type": "CREATIVE",
        "Section": secName,
        "Question": "Design a poster on Sustainable Urban Living with a 3-line concept note.",
        "Option A": "",
        "Option B": "",
        "Option C": "",
        "Option D": "",
        "Option E": "",
        "Correct Answer": "",
        "Range Min": "",
        "Range Max": "",
        "Marks": marksVal,
        "Negative Marks": 0,
        "Explanation": "Evaluated on composition, originality, and clarity of concept.",
      },
    ];

    let sample = [];
    if (importTargetSections.length > 0) {
      importTargetSections.forEach((sec) => {
        const secName = sec.section_name || defaultSectionName;
        const marksVal = Number(sec.marks_per_q || 4);
        const negVal = Number(sec.negative_marks_per_q || 0);
        const isSecCreative =
          String(sec.section_type || "").toLowerCase() === "creative" ||
          (isCreativeTestType && String(sec.section_type || "").toLowerCase() !== "non-creative");
        if (isSecCreative) {
          sample.push(...buildCreativeSample(secName, marksVal));
        } else {
          sample.push(...buildNonCreativeSamples(secName, marksVal, negVal));
        }
      });
    } else {
      sample = [
        ...buildNonCreativeSamples(defaultSectionName, 4, 1),
        ...buildCreativeSample(defaultSectionName, 25),
      ];
    }

    const sectionRows =
      importTargetSections.length > 0
        ? importTargetSections.map((sec, idx) => ({
            "S.No": idx + 1,
            "Test Name": selectedTestObj?.test_name || `Test #${importTargetTestId}`,
            "Course": selectedTestObj?.course_name || "",
            "Section Name (Copy Exact)": sec.section_name,
            "Section Type": sec.section_type || (isCreativeTestType ? "Creative" : "Non-Creative"),
            "Target Questions": Number(sec.total_q || 0),
            "Marks per Q": Number(sec.marks_per_q || 0),
            "Negative Marks per Q": Number(sec.negative_marks_per_q || 0),
          }))
        : [
            {
              "S.No": 1,
              "Test Name": "No test selected",
              "Course": "",
              "Section Name (Copy Exact)": "Select a Course & Test in the modal first",
              "Section Type": "-",
              "Target Questions": 0,
              "Marks per Q": 0,
              "Negative Marks per Q": 0,
            },
          ];

    const instructions = [
      { Column: "Question Type", Required: "Yes", Format_Rules: "MCQ | MSQ | TRUE_FALSE | INTEGER | ONE_WORD | SHORT_ANSWER | CREATIVE" },
      { Column: "Section", Required: "Optional", Format_Rules: "Copy exact Section Name from the 'Test Sections' sheet; leave blank to use the Target Section dropdown." },
      { Column: "Question", Required: "Yes", Format_Rules: "Full question text / prompt." },
      { Column: "Option A - E", Required: "MCQ / MSQ", Format_Rules: "Provide at least Option A and Option B for MCQ/MSQ." },
      { Column: "Correct Answer", Required: "Objective", Format_Rules: "MCQ: A..E | MSQ: A,C,D | TRUE_FALSE: True or False | INTEGER: number | ONE_WORD: exact word" },
      { Column: "Range Min / Max", Required: "Optional (INTEGER)", Format_Rules: "Numeric tolerance range (Min <= Max) for Integer/NAT questions." },
      { Column: "Marks / Negative Marks", Required: "Optional", Format_Rules: "Positive numbers; leave blank to inherit section default marks." },
      { Column: "Explanation", Required: "Optional", Format_Rules: "Solution or evaluation rubric shown in report." },
    ];

    const ws = XLSX.utils.json_to_sheet(sample);
    ws["!cols"] = [
      { wch: 16 },
      { wch: 24 },
      { wch: 52 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 14 },
      { wch: 44 },
    ];
    const wsSections = XLSX.utils.json_to_sheet(sectionRows);
    wsSections["!cols"] = [
      { wch: 8 },
      { wch: 26 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
      { wch: 20 },
    ];
    const wsGuide = XLSX.utils.json_to_sheet(instructions);
    wsGuide["!cols"] = [{ wch: 24 }, { wch: 20 }, { wch: 84 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Questions");
    XLSX.utils.book_append_sheet(wb, wsSections, "Test Sections");
    XLSX.utils.book_append_sheet(wb, wsGuide, "Instructions");

    const safeTestSlug = String(selectedTestObj?.test_name || "Test")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    XLSX.writeFile(wb, `${safeTestSlug}_Questions_Import_Template.xlsx`);
  };

  // Execute Import (File OR Question Bank)
  const handleExecuteImport = async () => {
    if (!importCourseId) {
      showToast("error", "Please select a course first!");
      return;
    }
    if (!importTargetTestId) {
      showToast("error", "Please select a target test for this course!");
      return;
    }
    if (!importTargetSectionId) {
      showToast("error", "Please select a target section!");
      return;
    }

    const targetTestNumId = Number(importTargetTestId);

    if (importMode === "file") {
      const validRows = importFileRows.filter((r) => r._isValid);
      if (validRows.length === 0) {
        showToast("error", "Please upload a file with at least one valid question!");
        return;
      }
      setImporting(true);
      try {
        const res = await lmsAPI.importTestQuestions(targetTestNumId, {
          questions: validRows,
          target_section_id: Number(importTargetSectionId),
        });
        if (res.data?.success) {
          showToast("success", res.data.message || `Imported ${validRows.length} questions!`);
          setShowImportModal(false);
          setImportFileRows([]);
          setImportFileName("");
          if (targetTestNumId !== Number(activeTestId)) {
            setActiveTestId(targetTestNumId);
            setSearchParams({ testId: String(targetTestNumId) });
          } else {
            await fetchQuestionsData();
          }
        }
      } catch (err) {
        console.error("Import file questions error:", err);
        showToast("error", err.response?.data?.message || "Failed to import questions from file");
      } finally {
        setImporting(false);
      }
      return;
    }

    if (selectedBankIds.length === 0) {
      showToast("error", "Please select at least one question to import!");
      return;
    }
    setImporting(true);
    try {
      const res = await lmsAPI.importTestQuestions(targetTestNumId, {
        question_ids: selectedBankIds,
        target_section_id: Number(importTargetSectionId),
      });
      if (res.data?.success) {
        showToast("success", res.data.message || `Imported ${selectedBankIds.length} questions!`);
        setShowImportModal(false);
        setSelectedBankIds([]);
        if (targetTestNumId !== Number(activeTestId)) {
          setActiveTestId(targetTestNumId);
          setSearchParams({ testId: String(targetTestNumId) });
        } else {
          await fetchQuestionsData();
        }
      }
    } catch (err) {
      console.error("Import questions error:", err);
      showToast("error", err.response?.data?.message || "Failed to import questions");
    } finally {
      setImporting(false);
    }
  };

  // Export questions to CSV
  const handleExportCSV = () => {
    if (questions.length === 0) {
      showToast("error", "No questions to export");
      return;
    }
    const headers = ["SN", "Type", "Section", "Question", "Option A", "Option B", "Option C", "Option D", "Option E", "Correct Answer", "Marks", "Status"];
    const rows = questions.map((q, idx) => [
      idx + 1,
      q.question_type,
      `"${(q.section_name || "").replace(/"/g, '""')}"`,
      `"${(q.question_text || "").replace(/<[^>]+>/g, "").replace(/"/g, '""')}"`,
      `"${(q.option_a || "").replace(/"/g, '""')}"`,
      `"${(q.option_b || "").replace(/"/g, '""')}"`,
      `"${(q.option_c || "").replace(/"/g, '""')}"`,
      `"${(q.option_d || "").replace(/"/g, '""')}"`,
      `"${(q.option_e || "").replace(/"/g, '""')}"`,
      `"${(q.correct_answer || "").replace(/"/g, '""')}"`,
      q.marks || 1.0,
      q.status || "Active",
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `QuestionBank_${selectedTestObj?.test_name || "Test"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Exported CSV successfully!");
  };

  const getFullPaperPayload = async () => {
    let paperQuestions = questions;
    let paperSections = sections;
    let paperTest = selectedTestObj;

    if (debouncedSearch || statusFilter || sectionFilter || typeFilter) {
      const res = await lmsAPI.getTestQuestions(activeTestId, {});
      if (res.data?.success) {
        paperQuestions = res.data.questions || questions;
        paperSections = res.data.sections || sections;
        paperTest = res.data.test || selectedTestObj;
      }
    }

    return {
      test: paperTest || {},
      questions: paperQuestions,
      sections: paperSections,
      includeAnswerKey: false,
    };
  };

  // Download PAHAL-branded Offline Question Paper (PDF via Print)
  const handleDownloadOfflinePaper = async () => {
    if (!activeTestId) {
      showToast("error", "Please select a test first.");
      return;
    }
    try {
      const payload = await getFullPaperPayload();
      openOfflineQuestionPaperPrint(payload);
    } catch (err) {
      console.error("Offline paper generation error:", err);
      showToast("error", err?.message || "Failed to generate offline question paper.");
    }
  };

  // Download PAHAL-branded Offline Question Paper (Word .doc)
  const handleDownloadOfflineWord = async () => {
    if (!activeTestId) {
      showToast("error", "Please select a test first.");
      return;
    }
    try {
      const payload = await getFullPaperPayload();
      await downloadOfflineQuestionPaperWord(payload);
      showToast("success", "Offline Question Paper (.doc) downloaded!");
    } catch (err) {
      console.error("Offline Word paper generation error:", err);
      showToast("error", err?.message || "Failed to download Word question paper.");
    }
  };

  return (
    <AdminLayout
      title="Question Bank"
      pageName="Question Bank"
      icon={<FileQuestion size={24} className="lead-page-title-icon" />}
      subtitle="Manage, configure, and curate mock questions with 4 question forms (MCQ, MSQ, NAT, One Word)."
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

        {/* 1. TOP UTILITY BAR (Matching Screenshot 1 Breadcrumbs & Export Links) */}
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
          {/* Left: Breadcrumbs navigation back to Test Series */}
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
            <span style={{ color: "#64748b", fontWeight: 500 }}>
              {selectedTestObj?.test_name || "Question Bank"}
            </span>
            {selectedTestObj?.course_name && (
              <span
                style={{
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  padding: "2px 8px",
                  borderRadius: "12px",
                  fontSize: "11px",
                  fontWeight: 600,
                }}
              >
                {selectedTestObj.course_name}
              </span>
            )}
          </div>

          {/* Right: Export & Comprehensions Links */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <button
              type="button"
              onClick={handleExportCSV}
              style={utilityLinkBtnStyle}
              title="Export as Excel / CSV"
            >
              <FileSpreadsheet size={14} style={{ color: "#16a34a" }} /> XLS
            </button>
            <span style={{ color: "#cbd5e1" }}>&gt;</span>
            <button
              type="button"
              onClick={handleDownloadOfflineWord}
              style={utilityLinkBtnStyle}
              title="Download Offline Question Paper (.doc)"
            >
              <FileText size={14} style={{ color: "#2563eb" }} /> WORD
            </button>
            <span style={{ color: "#cbd5e1" }}>&gt;</span>
            <button
              type="button"
              onClick={handleDownloadOfflinePaper}
              style={utilityLinkBtnStyle}
              title="Download Offline Question Paper (PDF)"
            >
              <Printer size={14} style={{ color: "#dc2626" }} /> PDF
            </button>
            <span style={{ color: "#cbd5e1" }}>&gt;</span>
            <button
              type="button"
              onClick={() => navigate(`/test-series/comprehensions${activeTestId ? `?testId=${activeTestId}` : ""}`)}
              style={{
                ...utilityLinkBtnStyle,
                color: "#2563eb",
                fontWeight: 700,
              }}
              title="Manage Reading Comprehension Passages on Dedicated Page"
            >
              + COMPREHENSIONS {comprehensions.length > 0 && `(${comprehensions.length})`}
            </button>
          </div>
        </div>

        {/* 2. MAIN ACTION HEADER (Matching Screenshot 1: QUESTION BANK | Selector | + ADD NEW QUESTION | + IMPORT QUESTION | Search) */}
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
          {/* Left Title & Test Selector */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            <h2
              style={{
                margin: 0,
                fontSize: "17px",
                fontWeight: 700,
                color: "#0f172a",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              QUESTION BANK
            </h2>

            {/* Test Selector Dropdown */}
            <div style={{ minWidth: "240px" }}>
              <Select
                options={tests.map((t) => ({
                  value: String(t.id),
                  label: `${t.test_name} (${t.course_name || "General"})`,
                }))}
                value={(() => {
                  const match = tests.find((t) => String(t.id) === String(activeTestId));
                  return match
                    ? {
                      value: String(match.id),
                      label: `${match.test_name} (${match.course_name || "General"})`,
                    }
                    : null;
                })()}
                onChange={(opt) => opt && handleSwitchTest(opt.value)}
                isSearchable
                styles={standard38SelectStyles}
              />
            </div>

            {/* + ADD NEW QUESTION BUTTON (Green) */}
            <button
              type="button"
              onClick={openCreateQuestionModal}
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
              <Plus size={15} strokeWidth={2.5} /> ADD NEW QUESTION
            </button>

            {/* + IMPORT QUESTION BUTTON (Green) */}
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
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
              <Plus size={15} strokeWidth={2.5} /> IMPORT QUESTION
            </button>
          </div>

          {/* Right Search Input */}
          <div style={{ position: "relative", minWidth: "220px" }}>
            <input
              type="text"
              placeholder="Search..."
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

        {/* 3. SECTION & TYPE FILTER BAR (Matching Screenshot 1: Select Section | Search Button) */}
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
          {/* Select Section Dropdown */}
          <div style={{ minWidth: "195px" }}>
            <Select
              options={[
                { value: "all", label: "Select Section (All)" },
                ...sections.map((sec) => {
                  const cnt = sectionQuestionCounts[String(sec.id)] || 0;
                  const maxQ = Number(sec.total_q || 0);
                  return {
                    value: String(sec.id),
                    label: `${sec.section_name} (${cnt}/${maxQ} Qs · ${sec.marks_per_q} Marks)`,
                  };
                }),
              ]}
              value={(() => {
                if (sectionFilter === "all") return { value: "all", label: "Select Section (All)" };
                const match = sections.find((sec) => String(sec.id) === String(sectionFilter));
                if (!match) return { value: "all", label: "Select Section (All)" };
                const cnt = sectionQuestionCounts[String(match.id)] || 0;
                const maxQ = Number(match.total_q || 0);
                return {
                  value: String(match.id),
                  label: `${match.section_name} (${cnt}/${maxQ} Qs · ${match.marks_per_q} Marks)`,
                };
              })()}
              onChange={(opt) => setSectionFilter(opt?.value || "all")}
              isSearchable
              styles={standard38SelectStyles}
            />
          </div>

          {/* Select Question Type Dropdown */}
          <div style={{ minWidth: "175px" }}>
            <Select
              options={[
                { value: "all", label: "All Forms / Types" },
                { value: "MCQ", label: "MCQ (Single Choice)" },
                { value: "MSQ", label: "MSQ (Multiple Select)" },
                { value: "INTEGER", label: "Integer / NAT" },
                { value: "ONE_WORD", label: "One Word" },
              ]}
              value={{
                value: typeFilter,
                label:
                  typeFilter === "MCQ"
                    ? "MCQ (Single Choice)"
                    : typeFilter === "MSQ"
                      ? "MSQ (Multiple Select)"
                      : typeFilter === "INTEGER"
                        ? "Integer / NAT"
                        : typeFilter === "ONE_WORD"
                          ? "One Word"
                          : "All Forms / Types",
              }}
              onChange={(opt) => setTypeFilter(opt?.value || "all")}
              isSearchable={false}
              styles={standard38SelectStyles}
            />
          </div>

          {/* Status Dropdown */}
          <div style={{ minWidth: "150px" }}>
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
            />
          </div>

          {/* Search Action Button */}
          <button
            type="button"
            onClick={() => fetchQuestionsData(true)}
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
              setSearch("");
              setSectionFilter("all");
              setTypeFilter("all");
              setStatusFilter("all");
            }}
            style={{
              background: "#f1f5f9",
              color: "#475569",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              padding: "7px 12px",
              fontSize: "13px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>

        {/* 4. LIST META BAR: Red/Green Indicator Dots & Record Count */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 4px",
            fontSize: "13px",
            color: "#64748b",
            fontWeight: 500,
          }}
        >
          {/* Status Dots */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
              onClick={() => setStatusFilter("Inactive")}
              title="Filter Inactive"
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
                Inactive ({qbStats.inactiveQuestions})
              </span>
            </span>
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
              onClick={() => setStatusFilter("Active")}
              title="Filter Active"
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
                Active ({qbStats.activeQuestions})
              </span>
            </span>

            {/* Question Type Counters */}
            <span style={{ marginLeft: "12px", fontSize: "12px", color: "#94a3b8" }}>
              MCQ: <strong style={{ color: "#334155" }}>{qbStats.mcqCount}</strong> | MSQ:{" "}
              <strong style={{ color: "#334155" }}>{qbStats.msqCount}</strong> | NAT:{" "}
              <strong style={{ color: "#334155" }}>{qbStats.intCount}</strong> | One Word:{" "}
              <strong style={{ color: "#334155" }}>{qbStats.oneWordCount}</strong>
            </span>
          </div>

          {/* Record Count & Bulk Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {selectedQuestionIds.length > 0 && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "6px",
                  padding: "4px 10px",
                }}
              >
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#991b1b" }}>
                  {selectedQuestionIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={handleBulkDeleteQuestions}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    background: "#dc2626",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "5px",
                    padding: "4px 10px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={12} /> Delete Selected
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedQuestionIds([])}
                  style={{
                    background: "transparent",
                    color: "#64748b",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: 500,
                    cursor: "pointer",
                    padding: "2px 4px",
                  }}
                >
                  Clear
                </button>
              </div>
            )}
            <div style={{ fontWeight: 600, color: "#334155" }}>
              Record = {questions.length}
            </div>
          </div>
        </div>

        {/* 5. QUESTION LIST TABLE (Matching Screenshot 1 Exact Table Structure) */}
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
                <th style={{ width: "90px", padding: "12px 14px", textAlign: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      checked={questions.length > 0 && selectedQuestionIds.length === questions.length}
                      onChange={handleSelectAll}
                      style={{ cursor: "pointer" }}
                      title="Select All"
                    />
                    <span>SN</span>
                  </div>
                </th>
                <th style={{ padding: "12px 16px" }}>QUESTION DETAILS</th>
                <th style={{ width: "100px", padding: "12px 16px", textAlign: "center" }}>QN</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={3} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                    <RotateCw size={24} className="spin-icon" style={{ marginBottom: "8px" }} />
                    <div>Loading questions for this test series...</div>
                  </td>
                </tr>
              ) : questions.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ textAlign: "center", padding: "50px 20px" }}>
                    <FileQuestion size={44} style={{ color: "#94a3b8", marginBottom: "12px" }} />
                    <div style={{ fontSize: "16px", fontWeight: 600, color: "#1e293b", marginBottom: "4px" }}>
                      No questions found in this Question Bank
                    </div>
                    <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px" }}>
                      Get started by adding questions or importing from the central question repository.
                    </div>
                    <div style={{ display: "inline-flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={openCreateQuestionModal}
                        style={{
                          background: "#16a34a",
                          color: "#fff",
                          border: "none",
                          padding: "8px 16px",
                          borderRadius: "6px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        + Add First Question
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowImportModal(true)}
                        style={{
                          background: "#0284c7",
                          color: "#fff",
                          border: "none",
                          padding: "8px 16px",
                          borderRadius: "6px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        + Import Questions
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                questions.map((q, idx) => {
                  const isSelected = selectedQuestionIds.includes(q.id);
                  const isMSQ = q.question_type === "MSQ";
                  const isInteger = q.question_type === "INTEGER";
                  const isOneWord = q.question_type === "ONE_WORD";
                  const isMCQ = !isMSQ && !isInteger && !isOneWord;

                  return (
                    <tr
                      key={q.id}
                      style={{
                        borderBottom: "1px solid #e2e8f0",
                        background: isSelected ? "#f0fdf4" : idx % 2 === 0 ? "#ffffff" : "#fdfdfe",
                        transition: "background 0.15s ease",
                      }}
                    >
                      {/* Column 1: SN, Checkbox, Status Dot, Type Badge */}
                      <td
                        style={{
                          verticalAlign: "top",
                          padding: "16px 10px",
                          textAlign: "center",
                          borderRight: "1px solid #f1f5f9",
                        }}
                      >
                        {/* Serial Number & Checkbox */}
                        <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
                          {idx + 1}
                        </div>
                        <div style={{ marginBottom: "8px" }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectQuestion(q.id)}
                            style={{ cursor: "pointer" }}
                          />
                        </div>

                        {/* Status Dot (Green / Red) */}
                        <div style={{ marginBottom: "8px" }}>
                          <span
                            onClick={() => handleToggleQuestionStatus(q)}
                            style={{
                              display: "inline-block",
                              width: "11px",
                              height: "11px",
                              borderRadius: "50%",
                              background: q.status === "Active" ? "#22c55e" : "#ef4444",
                              cursor: "pointer",
                              boxShadow: q.status === "Active" ? "0 0 5px #86efac" : "0 0 5px #fca5a5",
                            }}
                            title={`Click to mark ${q.status === "Active" ? "Inactive" : "Active"}`}
                          />
                        </div>

                        {/* Question Type Badge */}
                        <span
                          style={{
                            display: "inline-block",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            letterSpacing: "0.5px",
                            background: isMCQ
                              ? "#eff6ff"
                              : isMSQ
                                ? "#fdf4ff"
                                : isInteger
                                  ? "#fef3c7"
                                  : q.question_type === "CREATIVE"
                                    ? "#f0fdf4"
                                    : "#ecfdf5",
                            color: isMCQ
                              ? "#1d4ed8"
                              : isMSQ
                                ? "#a21caf"
                                : isInteger
                                  ? "#b45309"
                                  : "#047857",
                            border: `1px solid ${isMCQ
                              ? "#bfdbfe"
                              : isMSQ
                                ? "#f5d0fe"
                                : isInteger
                                  ? "#fde68a"
                                  : "#a7f3d0"
                              }`,
                          }}
                        >
                          {q.question_type}
                        </span>
                      </td>

                      {/* Column 2: QUESTION DETAILS */}
                      <td style={{ verticalAlign: "top", padding: "16px 20px" }}>
                        {/* Section Header (Bold Uppercase e.g. "SECTION : GAT") */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            marginBottom: "8px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 800,
                              color: "#0f172a",
                              letterSpacing: "0.5px",
                            }}
                          >
                            SECTION : {q.section_name ? q.section_name.toUpperCase() : "GENERAL"}
                          </span>

                          {/* Comprehension Badge if linked */}
                          {q.comprehension_title && (
                            <span
                              style={{
                                background: "#f1f5f9",
                                color: "#475569",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: 600,
                              }}
                            >
                              📖 Passage: {q.comprehension_title}
                            </span>
                          )}

                          {/* Inline Edit Icon */}
                          <button
                            type="button"
                            onClick={() => openEditQuestionModal(q)}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#0284c7",
                              cursor: "pointer",
                              padding: "2px",
                              display: "inline-flex",
                              alignItems: "center",
                            }}
                            title="Edit this question"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>

                        {/* Question Text */}
                        <div
                          style={{
                            fontSize: "14px",
                            color: "#1e293b",
                            lineHeight: "1.6",
                            marginBottom: "12px",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                          dangerouslySetInnerHTML={{ __html: sanitizeRichContent(q.question_text) }}
                        />

                        {/* Options A, B, C, D, E (For MCQ & MSQ) */}
                        {(isMCQ || isMSQ) && (() => {
                          const optionList = [
                            { key: "a", label: "a)", text: q.option_a },
                            { key: "b", label: "b)", text: q.option_b },
                            { key: "c", label: "c)", text: q.option_c },
                            { key: "d", label: "d)", text: q.option_d },
                            { key: "e", label: "e)", text: q.option_e },
                          ].filter((o) => Boolean(o.text && String(o.text).trim()));

                          // Check if any option is long (> 35 chars) or contains HTML elements (images, tables, block elements)
                          const hasLongOption = optionList.some((o) => {
                            const plain = String(o.text).replace(/<[^>]+>/g, "").trim();
                            return plain.length > 35 || /<img|<table|<p|<div|<ul|<ol|<blockquote/i.test(o.text);
                          });

                          // Check if all options are very short (e.g. single numbers or short words <= 15 chars)
                          const isAllVeryShort = optionList.every((o) => {
                            const plain = String(o.text).replace(/<[^>]+>/g, "").trim();
                            return plain.length <= 15 && !/<img|<table|<p|<div|<ul|<ol|<blockquote/i.test(o.text);
                          });

                          return (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: hasLongOption
                                  ? "1fr"
                                  : isAllVeryShort
                                    ? "repeat(auto-fit, minmax(130px, 1fr))"
                                    : "repeat(auto-fit, minmax(320px, 1fr))",
                                gap: hasLongOption ? "10px" : "8px 24px",
                                marginBottom: "14px",
                                fontSize: "13px",
                                width: "100%",
                                boxSizing: "border-box",
                              }}
                            >
                              {optionList.map((opt) => (
                                <div
                                  key={opt.key}
                                  style={{
                                    display: "flex",
                                    gap: "8px",
                                    alignItems: "flex-start",
                                    minWidth: 0,
                                    width: "100%",
                                    boxSizing: "border-box",
                                  }}
                                >
                                  <strong
                                    style={{
                                      color: "#475569",
                                      flexShrink: 0,
                                      minWidth: "20px",
                                      paddingTop: "1px",
                                    }}
                                  >
                                    {opt.label}
                                  </strong>
                                  <div
                                    style={{
                                      flex: 1,
                                      minWidth: 0,
                                      wordBreak: "break-word",
                                      overflowWrap: "anywhere",
                                      lineHeight: "1.55",
                                    }}
                                    dangerouslySetInnerHTML={{ __html: sanitizeRichContent(opt.text) }}
                                  />
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        {/* Integer / Range display */}
                        {isInteger && (
                          <div
                            style={{
                              background: "#fffbeb",
                              border: "1px solid #fef3c7",
                              padding: "6px 12px",
                              borderRadius: "6px",
                              marginBottom: "12px",
                              fontSize: "13px",
                              color: "#92400e",
                            }}
                          >
                            <strong>Integer / Numeric Answer:</strong> {q.correct_answer || "N/A"}
                            {q.answer_range_min !== null && q.answer_range_max !== null && (
                              <span style={{ marginLeft: "12px", color: "#b45309" }}>
                                (Acceptable Range: {q.answer_range_min} to {q.answer_range_max})
                              </span>
                            )}
                          </div>
                        )}

                        {/* One Word display */}
                        {isOneWord && (
                          <div
                            style={{
                              background: "#ecfdf5",
                              border: "1px solid #a7f3d0",
                              padding: "8px 12px",
                              borderRadius: "6px",
                              marginBottom: "12px",
                              fontSize: "13px",
                              color: "#065f46",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              gap: "8px",
                            }}
                          >
                            <div>
                              <strong>Target Word / Phrase:</strong> <span style={{ fontFamily: "monospace", fontWeight: 700, fontSize: "13.5px" }}>"{q.correct_answer || ""}"</span>
                            </div>
                            <span
                              style={{
                                background: "#d1fae5",
                                color: "#047857",
                                fontSize: "11px",
                                fontWeight: 600,
                                padding: "2px 8px",
                                borderRadius: "12px",
                              }}
                              title="Flexible matching is enabled: students can enter variations in casing, hyphens, spaces, or concatenated words"
                            >
                              ✓ Flexible matching (case, hyphens, spaces &amp; concat accepted)
                            </span>
                          </div>
                        )}

                        {/* Correct Answer & Explanation Banner */}
                        <div
                          style={{
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "6px",
                            padding: "8px 12px",
                            fontSize: "12px",
                          }}
                        >
                          <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: "4px" }}>
                            CORRECT ANSWER &amp; EXPLANATION :{" "}
                            <span style={{ color: "#16a34a", textTransform: "uppercase" }}>
                              {isMCQ ? `${String(q.correct_answer).toLowerCase()})` : q.correct_answer}
                            </span>
                          </div>
                          {q.explanation ? (
                            <div
                              style={{ color: "#475569", lineHeight: "1.5", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                              dangerouslySetInnerHTML={{ __html: sanitizeRichContent(q.explanation) }}
                            />
                          ) : (
                            <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                              No detailed explanation provided.
                            </span>
                          )}
                        </div>

                        {/* Quick action buttons */}
                        <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                          <button
                            type="button"
                            onClick={() => openEditQuestionModal(q)}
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
                            onClick={() => handleDeleteQuestion(q)}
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
                            onClick={() => handleToggleQuestionStatus(q)}
                            style={{
                              background: "#f8fafc",
                              color: q.status === "Active" ? "#475569" : "#16a34a",
                              border: "1px solid #cbd5e1",
                              borderRadius: "4px",
                              padding: "3px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {q.status === "Active" ? "Mark Inactive" : "Mark Active"}
                          </button>
                        </div>
                      </td>

                      {/* Column 3: QN (Marks) */}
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
                            fontWeight: 700,
                            color: "#1e293b",
                            background: "#ffffff",
                            display: "inline-block",
                            minWidth: "48px",
                          }}
                        >
                          {Number(q.marks || 1.0).toFixed(1)}
                        </div>
                        {q.negative_marks > 0 && (
                          <div style={{ fontSize: "11px", color: "#dc2626", marginTop: "4px" }}>
                            -{Number(q.negative_marks).toFixed(2)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ======================================================== */}
        {/* 6. ADD / EDIT QUESTION MODAL (Matching Screenshots 2, 3, 4, 5) */}
        {/* ======================================================== */}
        {showQuestionModal && (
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
              {/* TOP HEADER (Solid Blue Banner matching Screenshot 2) */}
              <div
                style={{
                  background: "#0284c7",
                  color: "#ffffff",
                  padding: "10px 16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                {/* Left: Test Name ↺ */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: 700 }}>
                  <span>{selectedTestObj?.test_name || "Add Question"}</span>
                  <RotateCw
                    size={14}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setFormQText("");
                      setFormOptA("");
                      setFormOptB("");
                      setFormOptC("");
                      setFormOptD("");
                      setFormOptE("");
                      setFormQExplanation("");
                    }}
                    title="Reset Fields"
                  />
                </div>

                {/* Right: Question Type Selector Dropdown + Close X */}
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ minWidth: "135px" }}>
                    <Select
                      options={[
                        { value: "MCQ", label: "MCQ" },
                        { value: "MSQ", label: "MSQ" },
                        { value: "INTEGER", label: "Integer Type" },
                        { value: "ONE_WORD", label: "One Word" },
                        ...(selectedTestObj && Number(selectedTestObj.test_type) === 0
                          ? []
                          : [{ value: "CREATIVE", label: "Creative / Drawing" }]),
                      ]}
                      value={{
                        value: formQType,
                        label:
                          formQType === "INTEGER"
                            ? "Integer Type"
                            : formQType === "ONE_WORD"
                              ? "One Word"
                              : formQType === "CREATIVE"
                                ? "Creative / Drawing"
                                : formQType,
                      }}
                      onChange={(opt) => setFormQType(opt?.value || "MCQ")}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        control: (base, state) => ({
                          ...standard38SelectStyles.control(base, state),
                          minHeight: "30px",
                          height: "30px",
                          fontWeight: 700,
                        }),
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowQuestionModal(false)}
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
              </div>

              {/* FORM BODY (Scrollable) */}
              <form
                onSubmit={(e) => handleSaveQuestion(e, false)}
                style={{
                  overflowY: "auto",
                  padding: "16px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                {/* SUB-HEADER ROW: Section | Comprehension | Correct Answer (Matching Screenshot 2) */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: "12px",
                    background: "#f8fafc",
                    padding: "12px 14px",
                    borderRadius: "6px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  {/* Section Selector */}
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                      Section : *
                    </label>
                    <Select
                      options={[
                        { value: "", label: "Select Section" },
                        ...sections.map((sec) => {
                          const cnt = sectionQuestionCounts[String(sec.id)] || 0;
                          const maxQ = Number(sec.total_q || 0);
                          return {
                            value: String(sec.id),
                            label: `${sec.section_name} (${cnt}/${maxQ} Qs${cnt >= maxQ ? " - Full" : ""} · ${Number(sec.marks_per_q).toFixed(2)} Marks)`,
                          };
                        }),
                      ]}
                      value={(() => {
                        const match = sections.find((sec) => String(sec.id) === String(formSectionId));
                        if (!match) return { value: "", label: "Select Section" };
                        const cnt = sectionQuestionCounts[String(match.id)] || 0;
                        const maxQ = Number(match.total_q || 0);
                        return {
                          value: String(match.id),
                          label: `${match.section_name} (${cnt}/${maxQ} Qs${cnt >= maxQ ? " - Full" : ""} · ${Number(match.marks_per_q).toFixed(2)} Marks)`,
                        };
                      })()}
                      onChange={(opt) => handleFormSectionChange(opt?.value || "")}
                      isSearchable
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  {/* Comprehension Selector */}
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                      Comprehension :
                    </label>
                    <Select
                      options={[
                        { value: "", label: "No Comprehension" },
                        ...comprehensions.map((comp) => ({
                          value: String(comp.id),
                          label: comp.title,
                        })),
                      ]}
                      value={(() => {
                        const match = comprehensions.find(
                          (comp) => String(comp.id) === String(formComprehensionId)
                        );
                        return match
                          ? { value: String(match.id), label: match.title }
                          : { value: "", label: "No Comprehension" };
                      })()}
                      onChange={(opt) => setFormComprehensionId(opt?.value || "")}
                      isSearchable
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  {/* Dynamic Correct Answer Field based on formQType */}
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                      Correct Answer : *
                    </label>

                    {/* 1. MCQ: Single Dropdown (A, B, C, D, E) */}
                    {formQType === "MCQ" && (
                      <Select
                        options={["A", "B", "C", "D", "E"].map((opt) => ({
                          value: opt,
                          label: opt,
                        }))}
                        value={{ value: formCorrectAnswerMCQ, label: formCorrectAnswerMCQ }}
                        onChange={(opt) => setFormCorrectAnswerMCQ(opt?.value || "A")}
                        isSearchable={false}
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    )}

                    {/* 2. MSQ: Multi Checkboxes [A] [B] [C] [D] [E] */}
                    {formQType === "MSQ" && (
                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        {["A", "B", "C", "D", "E"].map((opt) => {
                          const isChecked = formCorrectAnswerMSQ.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => toggleMSQOption(opt)}
                              style={{
                                padding: "4px 8px",
                                borderRadius: "4px",
                                border: isChecked ? "1.5px solid #16a34a" : "1px solid #cbd5e1",
                                background: isChecked ? "#dcfce7" : "#ffffff",
                                color: isChecked ? "#15803d" : "#475569",
                                fontWeight: 700,
                                fontSize: "12px",
                                cursor: "pointer",
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* 3. Integer Type: Numeric Value */}
                    {formQType === "INTEGER" && (
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 42"
                        value={formCorrectAnswerInteger}
                        onChange={(e) => setFormCorrectAnswerInteger(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "6px 8px",
                          borderRadius: "4px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#92400e",
                          boxSizing: "border-box",
                        }}
                      />
                    )}

                    {/* 4. One Word: Text Input */}
                    {formQType === "ONE_WORD" && (
                      <div>
                        <input
                          type="text"
                          placeholder='e.g. New Delhi (or "New Delhi, Delhi NCR" for multiple variants)'
                          value={formCorrectAnswerOneWord}
                          onChange={(e) => setFormCorrectAnswerOneWord(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "4px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#065f46",
                            boxSizing: "border-box",
                          }}
                        />
                        <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", lineHeight: "1.4" }}>
                          💡 <b>Smart Flexible Matching:</b> Student answers like <code>new delhi</code>, <code>NEW DELHI</code>, <code>new-delhi</code>, or <code>newdelhi</code> (concatenated) will automatically match and be evaluated as correct.
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Integer Optional Acceptable Tolerance Range (Min / Max) */}
                {formQType === "INTEGER" && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      background: "#fffbeb",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  >
                    <span style={{ fontWeight: 600, color: "#92400e" }}>Acceptable Range (Optional):</span>
                    <input
                      type="number"
                      step="any"
                      placeholder="Min Range"
                      value={formAnswerRangeMin}
                      onChange={(e) => setFormAnswerRangeMin(e.target.value)}
                      style={{ padding: "4px 8px", borderRadius: "4px", border: "1px solid #fde68a", width: "120px" }}
                    />
                    <span>to</span>
                    <input
                      type="number"
                      step="any"
                      placeholder="Max Range"
                      value={formAnswerRangeMax}
                      onChange={(e) => setFormAnswerRangeMax(e.target.value)}
                      style={{ padding: "4px 8px", borderRadius: "4px", border: "1px solid #fde68a", width: "120px" }}
                    />
                  </div>
                )}

                {/* QUESTION NUMBER & MARKS ROW */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <label style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                      Question [
                    </label>
                    <input
                      type="number"
                      value={formQNumber}
                      onChange={(e) => setFormQNumber(e.target.value)}
                      style={{
                        width: "55px",
                        textAlign: "center",
                        padding: "4px",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13px",
                        fontWeight: 700,
                      }}
                    />
                    <label style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                      ] *
                    </label>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                      Marks:
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      value={formQMarks}
                      onChange={(e) => setFormQMarks(e.target.value)}
                      style={{
                        width: "60px",
                        textAlign: "center",
                        padding: "4px",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                        fontSize: "12px",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                      Negative Marks:
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      value={formQNegative}
                      onChange={(e) => setFormQNegative(e.target.value)}
                      style={{
                        width: "60px",
                        textAlign: "center",
                        padding: "4px",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                        fontSize: "12px",
                      }}
                    />
                  </div>
                </div>

                {/* QUESTION STATEMENT EDITOR (Rich formatting toolbar + textarea) */}
                <RichEditorField
                  label="Question Statement"
                  value={formQText}
                  onChange={setFormQText}
                  rows={4}
                  placeholder="Type or paste question statement here (supports HTML, math formulas, and images)..."
                  required
                  minHeight="110px"
                />

                {/* CONDITIONAL OPTIONS: Shown ONLY for MCQ and MSQ, Hidden for Integer and One Word */}
                {(formQType === "MCQ" || formQType === "MSQ") && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {/* Option A & Option B */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <RichEditorField
                        label="Option A"
                        value={formOptA}
                        onChange={setFormOptA}
                        rows={2}
                        placeholder="Option A content, text, formula, or image..."
                        required
                        compact
                        minHeight="70px"
                      />
                      <RichEditorField
                        label="Option B"
                        value={formOptB}
                        onChange={setFormOptB}
                        rows={2}
                        placeholder="Option B content, text, formula, or image..."
                        required
                        compact
                        minHeight="70px"
                      />
                    </div>

                    {/* Option C & Option D */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <RichEditorField
                        label="Option C"
                        value={formOptC}
                        onChange={setFormOptC}
                        rows={2}
                        placeholder="Option C content, text, formula, or image..."
                        compact
                        minHeight="70px"
                      />
                      <RichEditorField
                        label="Option D"
                        value={formOptD}
                        onChange={setFormOptD}
                        rows={2}
                        placeholder="Option D content, text, formula, or image..."
                        compact
                        minHeight="70px"
                      />
                    </div>

                    {/* Option E (Optional) */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <RichEditorField
                        label="Option E (Optional)"
                        value={formOptE}
                        onChange={setFormOptE}
                        rows={2}
                        placeholder="Option E content (if applicable)..."
                        compact
                        minHeight="70px"
                      />
                      <div />
                    </div>
                  </div>
                )}

                {/* SUB-PARTS & STUDENT PDF / IMAGE UPLOAD SLOTS */}
                {formQType === "CREATIVE" && (
                  <div
                    style={{
                      background: "#eff6ff",
                      border: "1px solid #bfdbfe",
                      color: "#1e40af",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    Faculty Evaluation Mode: No correct answer is required for Creative / Drawing questions. Assigned faculty will evaluate student uploads and assign marks manually.
                  </div>
                )}

                <div
                  style={{
                    background: formQType === "CREATIVE" ? "#f0fdf4" : "#f8fafc",
                    border: formQType === "CREATIVE" ? "1.5px solid #86efac" : "1px solid #e2e8f0",
                    borderRadius: "8px",
                    padding: "12px 14px",
                  }}
                >
                  <div
                    style={{
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      fontSize: "12px",
                      color: "#166534",
                      fontWeight: 600,
                    }}
                  >
                    Students can upload a PDF or multiple images for this question (automatically combined into one consolidated PDF).
                  </div>
                </div>

                {/* EXPLANATION EDITOR */}
                <RichEditorField
                  label="Explanation / Solution"
                  value={formQExplanation}
                  onChange={setFormQExplanation}
                  rows={3}
                  placeholder="Detailed explanation, steps, or solution..."
                  minHeight="85px"
                />

                {/* BOTTOM ACTION BUTTONS (Matching Screenshot 3: [Add Question] & [Add & Copy Question]) */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: "10px",
                    paddingTop: "10px",
                    borderTop: "1px solid #e2e8f0",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowQuestionModal(false)}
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

                  {/* Add Question Button */}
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
                    {submitting ? "Saving..." : editingQuestion ? "Update Question" : "Add Question"}
                  </button>

                  {/* Add & Copy Question Button (Only for new question) */}
                  {!editingQuestion && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={(e) => handleSaveQuestion(e, true)}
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
                      title="Saves this question and keeps the form open with same section & type for the next question"
                    >
                      Add &amp; Copy Question
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 7. COMPREHENSIONS MANAGEMENT MODAL */}
        {/* ======================================================== */}
        {showComprehensionModal && (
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
                maxWidth: "720px",
                maxHeight: "85vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.3)",
              }}
            >
              {/* Header */}
              <div
                style={{
                  background: "#1e293b",
                  color: "#ffffff",
                  padding: "12px 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: "15px", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                  <BookOpen size={17} /> Reading Comprehension Passages
                </div>
                <button
                  type="button"
                  onClick={() => setShowComprehensionModal(false)}
                  style={{ background: "transparent", border: "none", color: "#ffffff", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div style={{ overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                {/* Form to add new comprehension */}
                <form
                  onSubmit={handleAddComprehension}
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "6px",
                    padding: "14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b" }}>
                    + Add New Reading Passage
                  </div>
                  <input
                    type="text"
                    placeholder="Passage Title (e.g. Passage 1: Indian Geography)"
                    value={newCompTitle}
                    onChange={(e) => setNewCompTitle(e.target.value)}
                    required
                    style={{
                      padding: "8px 10px",
                      borderRadius: "4px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13px",
                    }}
                  />
                  <textarea
                    rows={4}
                    placeholder="Enter full passage / reading text..."
                    value={newCompPassage}
                    onChange={(e) => setNewCompPassage(e.target.value)}
                    required
                    style={{
                      padding: "8px 10px",
                      borderRadius: "4px",
                      border: "1px solid #cbd5e1",
                      fontSize: "12px",
                      fontFamily: "inherit",
                      resize: "vertical",
                    }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="submit"
                      disabled={savingComp}
                      style={{
                        background: "#16a34a",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "4px",
                        padding: "7px 16px",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: savingComp ? "not-allowed" : "pointer",
                      }}
                    >
                      {savingComp ? "Adding..." : "+ Save Passage"}
                    </button>
                  </div>
                </form>

                {/* Existing Passages List */}
                <div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>
                    Existing Passages ({comprehensions.length})
                  </div>
                  {comprehensions.length === 0 ? (
                    <div style={{ color: "#94a3b8", fontSize: "12px", fontStyle: "italic" }}>
                      No comprehension passages added yet.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {comprehensions.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            border: "1px solid #e2e8f0",
                            borderRadius: "6px",
                            padding: "10px 14px",
                            background: "#ffffff",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: "12px",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", marginBottom: "4px" }}>
                              {c.title}
                            </div>
                            <div style={{ fontSize: "12px", color: "#64748b", maxHeight: "100px", overflowY: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                              {c.passage_text}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteComprehension(c.id)}
                            style={{
                              background: "#fef2f2",
                              border: "1px solid #fecaca",
                              color: "#dc2626",
                              borderRadius: "4px",
                              padding: "4px 8px",
                              cursor: "pointer",
                              fontSize: "11px",
                              fontWeight: 600,
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 8. IMPORT QUESTIONS MODAL */}
        {/* ======================================================== */}
        {showImportModal && (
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
                maxWidth: "880px",
                maxHeight: "88vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.3)",
              }}
            >
              {/* Header */}
              <div
                style={{
                  background: "#16a34a",
                  color: "#ffffff",
                  padding: "12px 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: "15px", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                  <Plus size={18} /> Import Questions
                  {importTargetTestId &&
                    (() => {
                      const t = tests.find((x) => String(x.id) === String(importTargetTestId));
                      return t ? ` into ${t.test_name}` : "";
                    })()}
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  style={{ background: "transparent", border: "none", color: "#ffffff", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Step 1: Course & Target Test Selector (Course First) */}
              <div
                style={{
                  padding: "12px 18px",
                  background: "#f0fdf4",
                  borderBottom: "1px solid #bbf7d0",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                    1. Select Course * <span style={{ fontWeight: 500, color: "#475569" }}>(Required first)</span>
                  </label>
                  <Select
                    placeholder="-- Select Course --"
                    options={importCourses.map((c) => ({
                      value: String(c.ID),
                      label: c.coursename,
                    }))}
                    value={(() => {
                      const c = importCourses.find((x) => String(x.ID) === String(importCourseId));
                      return c ? { value: String(c.ID), label: c.coursename } : null;
                    })()}
                    onChange={(opt) => {
                      const nextCourseId = opt ? opt.value : "";
                      setImportCourseId(nextCourseId);
                      setImportFileRows([]);
                      setImportFileName("");
                      setSelectedBankIds([]);
                      if (!nextCourseId) {
                        setImportTargetTestId("");
                        return;
                      }
                      const courseObj = importCourses.find((x) => String(x.ID) === String(nextCourseId));
                      const cName = String(courseObj?.coursename || "").trim().toLowerCase();
                      const matchingTests = tests.filter(
                        (t) =>
                          (t.course_id && String(t.course_id) === String(nextCourseId)) ||
                          (cName && String(t.course_name || "").trim().toLowerCase() === cName)
                      );
                      setImportTargetTestId(matchingTests.length > 0 ? String(matchingTests[0].id) : "");
                    }}
                    isSearchable
                    menuPortalTarget={document.body}
                    styles={{
                      ...standard38SelectStyles,
                      menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                    2. Select Target Test *
                  </label>
                  <Select
                    isDisabled={!importCourseId || importFilteredTests.length === 0}
                    placeholder={
                      !importCourseId
                        ? "Select a course first..."
                        : importFilteredTests.length === 0
                          ? "No tests found for this course"
                          : "-- Select Test --"
                    }
                    options={importFilteredTests.map((t) => ({
                      value: String(t.id),
                      label: `${t.test_name} (${t.status})`,
                    }))}
                    value={(() => {
                      const t = importFilteredTests.find((x) => String(x.id) === String(importTargetTestId));
                      return t ? { value: String(t.id), label: `${t.test_name} (${t.status})` } : null;
                    })()}
                    onChange={(opt) => setImportTargetTestId(opt ? opt.value : "")}
                    isSearchable
                    menuPortalTarget={document.body}
                    styles={{
                      ...standard38SelectStyles,
                      menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                    }}
                  />
                  {importCourseId && importFilteredTests.length === 0 && (
                    <div style={{ fontSize: "11px", color: "#dc2626", marginTop: "4px", fontWeight: 600 }}>
                      No tests exist under this course yet. Create a test for this course first.
                    </div>
                  )}
                </div>
              </div>

              {/* Mode Switcher Tabs: Import from Excel/CSV vs Import from Question Bank */}
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  padding: "10px 18px 0 18px",
                  background: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <button
                  type="button"
                  onClick={() => setImportMode("file")}
                  style={{
                    padding: "8px 14px",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    border: "none",
                    borderBottom: importMode === "file" ? "2.5px solid #16a34a" : "2.5px solid transparent",
                    background: "transparent",
                    color: importMode === "file" ? "#15803d" : "#64748b",
                    cursor: "pointer",
                  }}
                >
                  Import from Excel / CSV (MCQ, MSQ, Integer, One Word)
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode("bank")}
                  style={{
                    padding: "8px 14px",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    border: "none",
                    borderBottom: importMode === "bank" ? "2.5px solid #16a34a" : "2.5px solid transparent",
                    background: "transparent",
                    color: importMode === "bank" ? "#15803d" : "#64748b",
                    cursor: "pointer",
                  }}
                >
                  Import from Question Bank
                </button>
              </div>

              {importMode === "file" ? (
                <>
                  <div style={{ padding: "14px 18px", overflowY: "auto", flex: 1 }}>
                    {/* Target Section + Template Bar */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginBottom: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Target Section:</span>
                        <div style={{ minWidth: "220px" }}>
                          <Select
                            isDisabled={!importTargetTestId || importTargetSections.length === 0}
                            placeholder={importTargetTestId ? "-- Select Section --" : "Select course & test first"}
                            options={importTargetSections.map((s) => ({ value: String(s.id), label: `${s.section_name} (${s.marks_per_q} Marks)` }))}
                            value={(() => {
                              const m = importTargetSections.find((s) => String(s.id) === String(importTargetSectionId));
                              return m ? { value: String(m.id), label: `${m.section_name} (${m.marks_per_q} Marks)` } : null;
                            })()}
                            onChange={(opt) => opt && setImportTargetSectionId(opt.value)}
                            isSearchable
                            menuPortalTarget={document.body}
                            styles={{
                              ...standard38SelectStyles,
                              menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                            }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleDownloadQuestionTemplate}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 12px",
                          borderRadius: "6px",
                          border: "1px solid #bbf7d0",
                          background: "#ecfdf5",
                          color: "#15803d",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Download size={14} /> Download Sample Template (.xlsx)
                      </button>
                    </div>

                    {/* Format Guide */}
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "9px 12px",
                        fontSize: "11.5px",
                        color: "#475569",
                        marginBottom: "12px",
                        lineHeight: 1.5,
                      }}
                    >
                      <b>Supported Types:</b> <code>MCQ</code> (<code>A</code>), <code>MSQ</code> (<code>A,C,D</code>), <code>TRUE_FALSE</code> (<code>True</code>/<code>False</code>), <code>INTEGER</code> (numeric or <code>Range Min</code>/<code>Range Max</code>), <code>ONE_WORD</code>, <code>SHORT_ANSWER</code>, <code>CREATIVE</code>.
                      <br />
                      <b>Template Columns:</b> <code>Question Type</code>, <code>Section</code>, <code>Question</code> (or <code>Question Text</code>), <code>Question Figure</code> (embedded Excel image or URL), <code>Option A..E</code> (or <code>Option 1 (A)..4 (D)</code>), <code>Correct Answer</code>, <code>Range Min</code>, <code>Range Max</code>, <code>Marks</code>, <code>Negative Marks</code>, <code>Explanation</code>. (Includes an <i>Instructions</i> sheet inside the Excel.)
                    </div>

                    {/* Upload Dropzone */}
                    <div
                      onClick={handleTriggerQuestionFilePicker}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!importCourseId) {
                          showToast("error", "Please select a Course first before uploading a file!");
                          return;
                        }
                        if (!importTargetTestId) {
                          showToast("error", "Please select a Target Test for this course!");
                          return;
                        }
                        const f = e.dataTransfer?.files?.[0];
                        if (f) handleParseQuestionFile(f);
                      }}
                      role="button"
                      tabIndex={0}
                      style={{
                        border: "1.5px dashed #cbd5e1",
                        borderRadius: "10px",
                        padding: importFileRows.length > 0 ? "16px" : "34px 20px",
                        textAlign: "center",
                        cursor: importCourseId && importTargetTestId ? "pointer" : "not-allowed",
                        opacity: importCourseId && importTargetTestId ? 1 : 0.6,
                        background: "#ffffff",
                        marginBottom: "14px",
                      }}
                    >
                      <Upload size={20} style={{ color: "#16a34a", marginBottom: "6px" }} />
                      <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a" }}>
                        {!importCourseId
                          ? "Select a Course above first to enable file upload"
                          : !importTargetTestId
                            ? "Select a Target Test above to enable file upload"
                            : importFileName
                              ? `Loaded: ${importFileName} (Click or drop another file to replace)`
                              : "Click to upload or drag & drop Excel / CSV question file"}
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "3px" }}>
                        Supports: MCQ, MSQ, True/False, Integer, One word, Short Answer, Creative (.xlsx, .xls, .csv)
                      </div>
                    </div>

                    {/* Parsed Questions Preview */}
                    {importFileRows.length > 0 && (
                      <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflowX: "auto", maxHeight: "260px", overflowY: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                          <thead>
                            <tr style={{ background: "#f1f5f9", color: "#475569", textAlign: "left", position: "sticky", top: 0 }}>
                              <th style={{ padding: "7px 10px" }}>#</th>
                              <th style={{ padding: "7px 10px" }}>Type</th>
                              <th style={{ padding: "7px 10px" }}>Section</th>
                              <th style={{ padding: "7px 10px" }}>Question</th>
                              <th style={{ padding: "7px 10px" }}>Answer</th>
                              <th style={{ padding: "7px 10px" }}>Marks</th>
                              <th style={{ padding: "7px 10px" }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {importFileRows.map((r) => {
                              const resolvedSecLabel =
                                r.section_name ||
                                importTargetSections.find((s) => String(s.id) === String(importTargetSectionId))?.section_name ||
                                "Default";
                              return (
                              <tr key={r._rowId} style={{ borderBottom: "1px solid #f1f5f9", background: r._isValid ? "#fff" : "#fef2f2" }}>
                                <td style={{ padding: "7px 10px", color: "#64748b" }}>{r._rowId}</td>
                                <td style={{ padding: "7px 10px" }}>
                                  <span style={{ background: "#eff6ff", color: "#1d4ed8", padding: "2px 6px", borderRadius: "4px", fontWeight: 700, fontSize: "11px" }}>
                                    {r.question_type}
                                  </span>
                                </td>
                                <td style={{ padding: "7px 10px", color: "#475569", fontSize: "11.5px" }}>
                                  {resolvedSecLabel}
                                </td>
                                <td style={{ padding: "7px 10px", maxWidth: "320px" }} title={r.question_text}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    {r.question_images?.length > 0 && (
                                      <img
                                        src={r.question_images[0]}
                                        alt="Figure"
                                        style={{
                                          width: "36px",
                                          height: "36px",
                                          objectFit: "cover",
                                          borderRadius: "4px",
                                          border: "1px solid #cbd5e1",
                                          flexShrink: 0,
                                        }}
                                      />
                                    )}
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                      {r.question_text || (r.question_images?.length > 0 ? "[Image Question]" : <span style={{ color: "#dc2626" }}>Missing question</span>)}
                                    </span>
                                  </div>
                                </td>
                                <td style={{ padding: "7px 10px", fontWeight: 600 }}>
                                  {r.correct_answer || (r.answer_range_min !== "" ? `${r.answer_range_min}-${r.answer_range_max}` : "-")}
                                </td>
                                <td style={{ padding: "7px 10px" }}>
                                  {r.marks || "Default"}{r.negative_marks ? ` / -${r.negative_marks}` : ""}
                                </td>
                                <td style={{ padding: "7px 10px" }}>
                                  {!r._isValid ? (
                                    <span style={{ color: "#dc2626", fontWeight: 700 }}>{r._errorReason || "Invalid"}</span>
                                  ) : r._missingAnswer ? (
                                    <span style={{ color: "#d97706", fontWeight: 700 }}>Ready (No Answer)</span>
                                  ) : (
                                    <span style={{ color: "#15803d", fontWeight: 700 }}>Ready</span>
                                  )}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* File Import Footer */}
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "#f8fafc",
                      borderTop: "1px solid #e2e8f0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                      Ready to import: {importFileRows.filter((r) => r._isValid).length} / {importFileRows.length} question(s)
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={() => setShowImportModal(false)}
                        style={{
                          background: "#ffffff",
                          border: "1px solid #cbd5e1",
                          borderRadius: "4px",
                          padding: "6px 14px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={importing || importFileRows.filter((r) => r._isValid).length === 0}
                        onClick={handleExecuteImport}
                        style={{
                          background: "#16a34a",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          padding: "6px 18px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: importing || importFileRows.filter((r) => r._isValid).length === 0 ? "not-allowed" : "pointer",
                          opacity: importing || importFileRows.filter((r) => r._isValid).length === 0 ? 0.6 : 1,
                        }}
                      >
                        {importing ? "Importing..." : `Import Questions (${importFileRows.filter((r) => r._isValid).length})`}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Filter Row in Import Modal */}
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    {/* Search Bank Questions */}
                    <div style={{ position: "relative", minWidth: "220px", flex: "1 1 220px" }}>
                      <Search
                        size={14}
                        style={{
                          position: "absolute",
                          left: "10px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          color: "#94a3b8",
                        }}
                      />
                      <input
                        type="text"
                        value={bankSearch}
                        onChange={(e) => setBankSearch(e.target.value)}
                        placeholder="Search question bank..."
                        style={{
                          width: "100%",
                          height: "38px",
                          padding: "0 10px 0 32px",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          outline: "none",
                        }}
                      />
                    </div>

                    {/* Question Type Filter */}
                    <div style={{ minWidth: "165px" }}>
                      <Select
                        options={[
                          { value: "all", label: "All Question Types" },
                          { value: "MCQ", label: "MCQ" },
                          { value: "MSQ", label: "MSQ" },
                          { value: "INTEGER", label: "Integer / NAT" },
                          { value: "ONE_WORD", label: "One Word" },
                        ]}
                        value={{
                          value: bankTypeFilter,
                          label:
                            bankTypeFilter === "INTEGER"
                              ? "Integer / NAT"
                              : bankTypeFilter === "ONE_WORD"
                                ? "One Word"
                                : bankTypeFilter === "all"
                                  ? "All Question Types"
                                  : bankTypeFilter,
                        }}
                        onChange={(opt) => setBankTypeFilter(opt?.value || "all")}
                        isSearchable={false}
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>

                    {/* Target Section Selector */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto" }}>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                        Import into Section:
                      </label>
                      <div style={{ minWidth: "200px" }}>
                        <Select
                          isDisabled={!importTargetTestId || importTargetSections.length === 0}
                          placeholder={importTargetTestId ? "-- Select Section --" : "Select course & test first"}
                          options={importTargetSections.map((s) => ({
                            value: String(s.id),
                            label: `${s.section_name} (${s.marks_per_q} Marks)`,
                          }))}
                          value={(() => {
                            const match = importTargetSections.find(
                              (s) => String(s.id) === String(importTargetSectionId)
                            );
                            return match
                              ? {
                                value: String(match.id),
                                label: `${match.section_name} (${match.marks_per_q} Marks)`,
                              }
                              : null;
                          })()}
                          onChange={(opt) => opt && setImportTargetSectionId(opt.value)}
                          isSearchable
                          menuPortalTarget={document.body}
                          styles={{
                            ...standard38SelectStyles,
                            menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Questions List */}
                  <div style={{ overflowY: "auto", flex: 1, padding: "12px 18px" }}>
                    {bankLoading ? (
                      <div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        <RotateCw size={24} className="spin-icon" style={{ marginBottom: "8px" }} />
                        <div>Loading questions...</div>
                      </div>
                    ) : bankQuestions.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        No available questions found to import.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {bankQuestions.map((bq) => {
                          const isChecked = selectedBankIds.includes(bq.id);
                          const selectedImportTest = tests.find((t) => String(t.id) === String(importTargetTestId));
                          const isCreativeBlocked =
                            selectedImportTest &&
                            Number(selectedImportTest.test_type) === 0 &&
                            String(bq.question_type || "").toUpperCase() === "CREATIVE";
                          return (
                            <div
                              key={bq.id}
                              style={{
                                border: isChecked ? "1.5px solid #16a34a" : "1px solid #e2e8f0",
                                background: isCreativeBlocked ? "#fef2f2" : isChecked ? "#f0fdf4" : "#ffffff",
                                opacity: isCreativeBlocked ? 0.6 : 1,
                                borderRadius: "6px",
                                padding: "10px 14px",
                                display: "flex",
                                alignItems: "flex-start",
                                gap: "12px",
                                cursor: isCreativeBlocked ? "not-allowed" : "pointer",
                              }}
                              onClick={() => {
                                if (isCreativeBlocked) {
                                  showToast("error", "Creative questions cannot be added to a Non-Creative test.");
                                  return;
                                }
                                setSelectedBankIds((prev) =>
                                  prev.includes(bq.id) ? prev.filter((i) => i !== bq.id) : [...prev, bq.id]
                                );
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => { }}
                                style={{ marginTop: "4px", cursor: "pointer" }}
                              />
                              <div style={{ flex: 1 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                                  <span
                                    style={{
                                      background: "#f1f5f9",
                                      padding: "2px 6px",
                                      borderRadius: "4px",
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      color: "#475569",
                                    }}
                                  >
                                    {bq.question_type}
                                  </span>
                                  <span style={{ fontSize: "11px", color: "#64748b" }}>
                                    Source: {bq.source_test_title || "General Bank"}
                                  </span>
                                  {bq.already_in_test && (
                                    <span style={{ fontSize: "10px", color: "#16a34a", fontWeight: 700 }}>
                                      ✓ Already in this test
                                    </span>
                                  )}
                                </div>
                                <div
                                  style={{ fontSize: "13px", color: "#1e293b", lineHeight: "1.5", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                                  dangerouslySetInnerHTML={{ __html: sanitizeRichContent(bq.question_text) }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "#f8fafc",
                      borderTop: "1px solid #e2e8f0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                      Selected: {selectedBankIds.length} question(s)
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={() => setShowImportModal(false)}
                        style={{
                          background: "#ffffff",
                          border: "1px solid #cbd5e1",
                          borderRadius: "4px",
                          padding: "6px 14px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={importing || selectedBankIds.length === 0}
                        onClick={handleExecuteImport}
                        style={{
                          background: "#16a34a",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          padding: "6px 18px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: importing || selectedBankIds.length === 0 ? "not-allowed" : "pointer",
                        }}
                      >
                        {importing ? "Importing..." : `Import Selected (${selectedBankIds.length})`}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

const optionInputStyle = {
  width: "100%",
  padding: "8px",
  borderRadius: "4px",
  border: "1px solid #cbd5e1",
  fontSize: "12px",
  fontFamily: "inherit",
  whiteSpace: "pre-wrap",
  boxSizing: "border-box",
  resize: "vertical",
};

const utilityLinkBtnStyle = {
  background: "transparent",
  border: "none",
  color: "#334155",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  padding: "2px 4px",
};

export default TestQuestionBankPage;
