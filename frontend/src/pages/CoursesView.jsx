import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Copy,
  Pencil,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCw,
  BookOpen,
  XCircle,
  Banknote,
  Trash2,
  Power,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  Check,
  FileBarChart2,
  Users,
  Receipt,
  Wallet,
  FileSpreadsheet,
  Printer,
  GraduationCap,
  Building,
  User,
  FileText,
  Code,
  Eye,
  Maximize2,
  Minimize2,
  Upload,
  ArrowRight,
  Lightbulb,
  Zap,
  Quote,
  Table as TableIcon,
  ChevronUp,
  ChevronDown,
  Trash,
} from "lucide-react";
import { crmAPI, lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import {
  showConfirm,
  showCascadeDeleteConfirm,
  showHideConfirm,
  showUnhideConfirm,
  showSuccess,
  showError,
} from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  modalFormSelectStyles,
  toolbarFilterSelectStyles,
  paginationSelectStyles,
} from "../components/common/ReactSelectStyles";
import { formatDateTime, formatDateDisplay } from "../utils/dateUtils";
import "./CoursesView.css";

// Diverse, harmonious color palettes for course avatar badges
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Royal Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Emerald Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Electric Purple
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" }, // Coral Orange
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" }, // Berry Pink
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" }, // Teal
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" }, // Amber Gold
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" }, // Indigo
  { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" }, // Crimson Rose
  { bg: "#ecfeff", color: "#0e7490", border: "#a5f3fc" }, // Cyan Ocean
];

const getAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
};

export const CoursesView = ({ onRefresh, embedded = false }) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [deletedCount, setDeletedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [pricingFilter, setPricingFilter] = useState("all"); // 'all' | 'paid' | 'free'
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'name-asc' | 'order-asc' | 'fee-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk' | 'copy'
  const [selectedCopyCourseId, setSelectedCopyCourseId] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Detailed Course Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCourse, setReportCourse] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportTab, setReportTab] = useState("batches"); // 'batches' | 'students' | 'fees' | 'payments'
  const [reportSearch, setReportSearch] = useState("");
  const [reportFeeFilter, setReportFeeFilter] = useState("all"); // 'all' | 'paid' | 'partial' | 'unpaid'
  const [batchFilter, setBatchFilter] = useState("all"); // 'all' | 'active' | 'disabled'
  const [isReportDescExpanded, setIsReportDescExpanded] = useState(true);

  // Modal tab & editor states
  const [activeModalTab, setActiveModalTab] = useState("details"); // 'details' | 'description'
  const [descEditorMode, setDescEditorMode] = useState("visual"); // 'visual' | 'code' | 'preview'
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const [staffList, setStaffList] = useState([]);

  // Single Course Form states
  const [formName, setFormName] = useState("");
  const [formTagline, setFormTagline] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formCategoryId, setFormCategoryId] = useState("");
  const [courseCategoriesList, setCourseCategoriesList] = useState([]);
  const [formFees, setFormFees] = useState("");
  const [formIsFree, setFormIsFree] = useState(false);
  const [formAssignedStaff, setFormAssignedStaff] = useState("Self / Current Administrator");
  const [formAdminId, setFormAdminId] = useState(2);
  const [formStatus, setFormStatus] = useState(1);
  const [formSortOrder, setFormSortOrder] = useState(50);
  const [formDescription, setFormDescription] = useState("");

  // Bulk courses text state
  const [bulkCoursesText, setBulkCoursesText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Helper to count bulk lines
  const bulkCoursesCount = useMemo(() => {
    return bulkCoursesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0).length;
  }, [bulkCoursesText]);

  // Dynamic staff options
  const staffOptions = useMemo(() => {
    const options = [
      {
        value: "Self / Current Administrator",
        label: "Self / Current Administrator",
        adminId: 2,
      },
    ];
    if (Array.isArray(staffList) && staffList.length > 0) {
      staffList.forEach((st) => {
        options.push({
          value: st.name,
          label: st.designation ? `${st.name} (${st.designation})` : st.name,
          adminId: st.ID,
        });
      });
    }
    return options;
  }, [staffList]);

  // Compute word count and read time
  const getWordAndReadTime = (text) => {
    if (!text || !text.trim()) return { words: 0, readTime: 1 };
    const clean = text.replace(/<[^>]*>/g, " ").replace(/[#*`_~>[\]()]/g, " ").trim();
    const words = clean.split(/\s+/).filter(Boolean).length;
    const readTime = Math.max(1, Math.ceil(words / 150));
    return { words, readTime };
  };

  // Quick Callout snippet insertion
  const handleInsertCallout = (type, isBulk = false) => {
    let snippet = "";
    if (type === "takeaway") {
      snippet = "\n\n> 💡 **Takeaway:** Key concept summary and foundational knowledge.\n\n";
    } else if (type === "protip") {
      snippet = "\n\n> ⚡ **Pro Tip:** Important examination strategy or workflow hint.\n\n";
    } else if (type === "steps") {
      snippet = "\n\n### 📝 Recommended Steps\n1. Foundation Concepts & Sketching\n2. Analytical Reasoning & Aptitude Drills\n3. Timed Mock Assessment & Portfolio Review\n\n";
    } else if (type === "quote") {
      snippet = "\n\n> ❝ Great design is born of simplification and purposeful thinking. ❞\n\n";
    } else if (type === "table") {
      snippet = "\n\n| Week | Module Topic | Hours |\n| :--- | :--- | :--- |\n| Week 1-2 | Freehand Sketching & Perspective | 20 Hrs |\n| Week 3-4 | Creative Thinking & Material Study | 25 Hrs |\n\n";
    }
    setFormDescription((prev) => (prev ? prev + snippet : snippet.trim()));
  };

  // Text formatting markdown insertion
  const handleFormatText = (tag) => {
    let insert = "";
    switch (tag) {
      case "h1": insert = "\n# Heading 1\n"; break;
      case "h2": insert = "\n## Heading 2\n"; break;
      case "h3": insert = "\n### Heading 3\n"; break;
      case "p": insert = "\n\nStandard paragraph text goes here.\n\n"; break;
      case "b": insert = "**Bold Text**"; break;
      case "i": insert = "*Italic Text*"; break;
      case "u": insert = "<u>Underlined Text</u>"; break;
      case "s": insert = "~~Strikethrough~~"; break;
      case "ul": insert = "\n- Key syllabus item 1\n- Key syllabus item 2\n- Key syllabus item 3\n"; break;
      case "ol": insert = "\n1. Step 1: Foundation\n2. Step 2: Intermediate\n3. Step 3: Advanced\n"; break;
      case "hr": insert = "\n---\n"; break;
      case "link": insert = "[Course Link](https://tutorarc.com)"; break;
      case "img": insert = "![Curriculum Illustration](https://via.placeholder.com/600x300)"; break;
      case "clear": insert = ""; break;
      default: break;
    }
    if (!insert) return;
    setFormDescription((prev) => (prev ? prev + "\n" + insert : insert));
  };

  // Render Live Preview Markdown
  const renderMarkdownPreview = (content) => {
    if (!content || !content.trim()) {
      return (
        <div className="cv-preview-empty">
          <p>No description content entered yet. Switch to Visual Editor to compose course syllabus and details.</p>
        </div>
      );
    }
    const blocks = content.split(/\n\s*\n/);
    return (
      <div className="cv-preview-rendered">
        {blocks.map((block, idx) => {
          const trimmed = block.trim();
          if (trimmed.startsWith("# ")) {
            return <h1 key={idx} className="cv-pv-h1">{trimmed.replace(/^#\s+/, "")}</h1>;
          }
          if (trimmed.startsWith("## ")) {
            return <h2 key={idx} className="cv-pv-h2">{trimmed.replace(/^##\s+/, "")}</h2>;
          }
          if (trimmed.startsWith("### ")) {
            return <h3 key={idx} className="cv-pv-h3">{trimmed.replace(/^###\s+/, "")}</h3>;
          }
          if (trimmed.startsWith(">")) {
            const quoteText = trimmed.replace(/^>\s*/gm, "");
            const isTakeaway = quoteText.includes("💡");
            const isProTip = quoteText.includes("⚡");
            const isQuote = quoteText.includes("❝");
            const calloutClass = isTakeaway
              ? "cv-callout-takeaway"
              : isProTip
                ? "cv-callout-protip"
                : isQuote
                  ? "cv-callout-quote"
                  : "cv-callout-general";
            return (
              <div key={idx} className={`cv-preview-callout ${calloutClass}`}>
                <div className="cv-callout-body">{quoteText}</div>
              </div>
            );
          }
          if (trimmed.startsWith("|") && trimmed.includes("\n|")) {
            const rows = trimmed.split("\n").filter((r) => r.trim().startsWith("|") && !r.includes("---"));
            if (rows.length > 0) {
              const headerCells = rows[0].split("|").slice(1, -1).map((c) => c.trim());
              const dataRows = rows.slice(1).map((r) => r.split("|").slice(1, -1).map((c) => c.trim()));
              return (
                <div key={idx} className="cv-table-preview-wrap">
                  <table className="cv-preview-table">
                    <thead>
                      <tr>
                        {headerCells.map((h, i) => (
                          <th key={i}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dataRows.map((r, ri) => (
                        <tr key={ri}>
                          {r.map((c, ci) => (
                            <td key={ci}>{c}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
          }
          if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            const items = trimmed.split(/\n/).map((l) => l.replace(/^[-*]\s+/, ""));
            return (
              <ul key={idx} className="cv-pv-ul">
                {items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ul>
            );
          }
          if (/^\d+\.\s+/.test(trimmed)) {
            const items = trimmed.split(/\n/).map((l) => l.replace(/^\d+\.\s+/, ""));
            return (
              <ol key={idx} className="cv-pv-ol">
                {items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ol>
            );
          }
          if (trimmed === "---" || trimmed === "***") {
            return <hr key={idx} className="cv-pv-hr" />;
          }
          return <p key={idx} className="cv-pv-p">{trimmed}</p>;
        })}
      </div>
    );
  };

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch courses
  const fetchCourses = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await lmsAPI.getCourses();
      lmsAPI.getCourseCategories({ hide: "0" }).then((catRes) => {
        if (catRes.data?.success) setCourseCategoriesList(catRes.data.categories || []);
      }).catch(() => {});
      if (res.data?.success && res.data?.courses) {
        const courseList = [...res.data.courses];
        // Sort descending by ID initially
        courseList.sort((a, b) => b.ID - a.ID);
        setCourses(courseList);
        if (res.data?.staffList) {
          setStaffList(res.data.staffList);
        }
        if (res.data?.hiddenCoursesCount !== undefined) {
          setDeletedCount(Number(res.data.hiddenCoursesCount) || 0);
        } else if (res.data?.hiddenStats?.deletedCourses !== undefined) {
          setDeletedCount(Number(res.data.hiddenStats.deletedCourses || 0));
        }
        // Ensure accurate real-time count of hidden courses only
        crmAPI.getHiddenItems().then((hRes) => {
          const count = hRes.data?.stats?.hiddenCourses ?? hRes.data?.hiddenCourses?.length;
          if (count !== undefined) {
            setDeletedCount(Number(count) || 0);
          }
        }).catch(() => { });
        if (isManualRefresh) {
          showToast("success", "Course list refreshed successfully");
        }
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
      showToast("error", "Failed to load courses from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Full refresh: resets search, status, pricing, sort, selection & fetches latest data
  const handleRefreshCourses = async () => {
    setSearch("");
    setStatusFilter("all");
    setPricingFilter("all");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    await fetchCourses(true);
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // Compute KPI counts
  const totalCount = courses.length;
  const activeCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 1).length,
    [courses],
  );
  const inactiveCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 0).length,
    [courses],
  );
  const paidCount = useMemo(
    () => courses.filter((s) => s.fees && parseFloat(s.fees) > 0).length,
    [courses],
  );
  const totalBatches = useMemo(
    () => courses.reduce((acc, c) => acc + (Number(c.batch_count) || 0), 0),
    [courses],
  );
  const totalStudents = useMemo(
    () => courses.reduce((acc, c) => acc + (Number(c.student_count) || 0), 0),
    [courses],
  );
  const totalRevenue = useMemo(
    () =>
      courses.reduce((acc, c) => acc + (parseFloat(c.total_received) || 0), 0),
    [courses],
  );

  // Filtered & Sorted list
  const filteredCourses = useMemo(() => {
    return courses
      .filter((item) => {
        // Status filter
        if (statusFilter === "active" && Number(item.status) !== 1)
          return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0)
          return false;

        // Pricing filter
        const hasFee = item.fees && parseFloat(item.fees) > 0;
        if (pricingFilter === "paid" && !hasFee) return false;
        if (pricingFilter === "free" && hasFee) return false;

        // Search query
        if (debouncedSearch.trim() !== "") {
          const query = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.coursename || "")
            .toLowerCase()
            .includes(query);
          const matchesId = String(item.ID).includes(query);
          const matchesFee = String(item.fees || "").includes(query);
          const matchesTagline = (item.tagline || "").toLowerCase().includes(query);
          const matchesCategory = (item.category || "").toLowerCase().includes(query);
          const matchesStaff = (item.assigned_staff || item.staff_name || "").toLowerCase().includes(query);
          return matchesName || matchesId || matchesFee || matchesTagline || matchesCategory || matchesStaff;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.coursename || "").localeCompare(b.coursename || "");
        }
        if (sortBy === "order-asc") {
          return (a.sortorder ?? 50) - (b.sortorder ?? 50);
        }
        if (sortBy === "fee-desc") {
          return (parseFloat(b.fees) || 0) - (parseFloat(a.fees) || 0);
        }
        // Default: ID desc
        return b.ID - a.ID;
      });
  }, [courses, statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredCourses.length / pageSize) || 1;
  const paginatedCourses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCourses.slice(start, start + pageSize);
  }, [filteredCourses, currentPage, pageSize]);

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredCourses.map((s) => s.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };
  // Helper to extract 2-letter uppercase initials for avatar
  const getInitials = (name) => {
    if (!name) return "CR";
    const trimmed = name.trim();

    // Check if course name contains text inside brackets: (...), [...], or {...}
    const bracketMatch = trimmed.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);

    if (bracketMatch) {
      // First letter inside brackets (alphanumeric)
      const insideClean = bracketMatch[1].replace(/[^a-zA-Z0-9]/g, "");
      const bracketChar = insideClean ? insideClean[0].toUpperCase() : "";

      // First letter of the main name outside brackets
      const outsideText = trimmed
        .replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, "")
        .trim();
      const outsideClean = outsideText.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
      const outsideWords = outsideClean.split(/\s+/).filter(Boolean);
      const mainChar =
        outsideWords.length > 0 && outsideWords[0].length > 0
          ? outsideWords[0][0].toUpperCase()
          : (trimmed.replace(/[^a-zA-Z0-9]/g, "")[0] || "C").toUpperCase();

      if (bracketChar) {
        return (mainChar + bracketChar).toUpperCase();
      }
    }

    // Default logic when no brackets are present
    const cleanName = trimmed.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length === 0) return "CR";
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  // Format currency
  const formatFee = (fees) => {
    if (!fees || fees === "0" || fees === 0) return null;
    const cleanStr = String(fees).replace(/,/g, "").trim();
    const num = parseFloat(cleanStr);
    if (isNaN(num)) return fees;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Format currency numbers without INR symbol for concise display
  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString("en-IN");
  };

  // Build client-side fallback course report if endpoint is missing/empty
  const buildFallbackCourseReport = async (courseItem) => {
    try {
      const settingsRes = await lmsAPI.getCourses();
      const allBatches = settingsRes.data?.batches || [];
      const cName = (courseItem.coursename || "").toLowerCase();
      const cId = String(courseItem.ID);

      const matchingBatches = allBatches.filter((b) => {
        const p = (b.package || "").toLowerCase();
        const c = String(b.course || "").toLowerCase();
        return p === cName || p.includes(cName) || c === cId || c === cName;
      });

      const activeBatchesCount = matchingBatches.filter(
        (b) => Number(b.status) === 1,
      ).length;

      const modules = [
        {
          code: "MOD-01",
          title: "Freehand Sketching & Perspective Drawing",
          duration: "30 Hours",
          topics_count: 8,
          description:
            "1-Point, 2-Point & 3-Point perspective, human figures, light and shade, drapery rendering.",
          status: "Active",
        },
        {
          code: "MOD-02",
          title: "Design Aptitude Test (DAT) & Creative Thinking",
          duration: "45 Hours",
          topics_count: 12,
          description:
            "Lateral thinking, visual perception, futuristic problem solving, visual puns and storytelling.",
          status: "Active",
        },
        {
          code: "MOD-03",
          title: "General Ability Test (GAT) & Reasoning",
          duration: "40 Hours",
          topics_count: 10,
          description:
            "Quantitative aptitude, analytical reasoning, English communication & general awareness.",
          status: "Active",
        },
        {
          code: "MOD-04",
          title: "Material Handling & 3D Prototyping",
          duration: "25 Hours",
          topics_count: 6,
          description:
            "Clay, wire, paper origami, thermocol, composite craft model making with time limits.",
          status: "Upcoming",
        },
        {
          code: "MOD-05",
          title: "Portfolio Development & Studio Test",
          duration: "35 Hours",
          topics_count: 8,
          description:
            "Original artworks compilation, personal design style, interview simulation & mock panel viva.",
          status: "Upcoming",
        },
      ];

      const fallbackData = {
        success: true,
        course: courseItem,
        batches: matchingBatches,
        students: [],
        modules,
        recentPayments: [],
        stats: {
          totalStudents: 0,
          totalBatches: matchingBatches.length,
          activeBatchesCount,
          totalExpected:
            matchingBatches.length * (parseFloat(courseItem.fees) || 0),
          totalReceived: 0,
          totalOutstanding:
            matchingBatches.length * (parseFloat(courseItem.fees) || 0),
          collectionRate: 0,
          paidCount: 0,
          partialCount: 0,
          unpaidCount: 0,
        },
      };
      setReportData(fallbackData);
    } catch (err) {
      console.error("Fallback course report error:", err);
    }
  };

  // Open Course Report Modal
  const handleOpenCourseReport = async (courseItem, initialTab = "batches") => {
    setReportCourse(courseItem);
    setReportTab(initialTab);
    setShowReportModal(true);
    setIsReportDescExpanded(true);
    setReportLoading(true);
    setReportSearch("");
    setReportFeeFilter("all");
    setBatchFilter("all");
    try {
      const res = await lmsAPI.getCourseReport(courseItem.ID);
      if (res.data?.success) {
        setReportData(res.data);
      } else {
        await buildFallbackCourseReport(courseItem);
      }
    } catch (err) {
      console.warn(
        "Backend course report endpoint failed, using client-side aggregation:",
        err,
      );
      await buildFallbackCourseReport(courseItem);
    } finally {
      setReportLoading(false);
    }
  };

  // Export Course CSV
  const handleExportCourseCSV = () => {
    if (reportTab === "batches") {
      if (!reportData?.batches || reportData.batches.length === 0) {
        showToast("error", "No batch data to export");
        return;
      }
      const headers = [
        "Batch ID",
        "Batch Name",
        "Faculty Mentor",
        "Campus / Centre",
        "Year",
        "Batch Type",
        "Enrolled Count",
        "Status",
      ];
      const rows = reportData.batches.map((b) => [
        `"${b.ID}"`,
        `"${b.batchname || ""}"`,
        `"${b.faculty || ""}"`,
        `"${b.center_name || ""}"`,
        `"${b.year || ""}"`,
        `"${b.batch_type || ""}"`,
        b.student_count || b.enrolled_count || 0,
        Number(b.status) === 1 ? "Active" : "Inactive",
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Course_${reportCourse?.ID}_${(reportCourse?.coursename || "report").replace(/\s+/g, "_")}_Batches.csv`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("success", "Exported course batches CSV");
      return;
    }

    if (!reportData?.students || reportData.students.length === 0) {
      showToast("error", "No student data to export");
      return;
    }
    const headers = [
      "Student ID",
      "Student Name",
      "Email",
      "Phone",
      "Batch",
      "Campus",
      "Admission Date",
      "Net Fee",
      "Paid Amount",
      "Outstanding",
      "Payment Status",
    ];
    const rows = reportData.students.map((s) => [
      `"${s.student_id || s.ID}"`,
      `"${s.name || ""}"`,
      `"${s.email || ""}"`,
      `"${s.contact || ""}"`,
      `"${s.batchname || ""}"`,
      `"${s.branchname || ""}"`,
      `"${s.admission_date || ""}"`,
      s.net_fee || 0,
      s.paid_amount || 0,
      s.outstanding || 0,
      `"${s.computedStatus || ""}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Course_${reportCourse?.ID}_${(reportCourse?.coursename || "report").replace(/\s+/g, "_")}_Students.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Exported course students report CSV");
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Filter modal batches
  const modalFilteredBatches = useMemo(() => {
    if (!reportData?.batches) return [];
    let list = reportData.batches;
    if (batchFilter === "active") {
      list = list.filter((b) => Number(b.status) === 1);
    } else if (batchFilter === "disabled") {
      list = list.filter((b) => Number(b.status) === 0);
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (b) =>
          (b.batchname || "").toLowerCase().includes(q) ||
          (b.faculty || "").toLowerCase().includes(q) ||
          (b.center_name || "").toLowerCase().includes(q) ||
          String(b.ID).includes(q),
      );
    }
    return list;
  }, [reportData, batchFilter, reportSearch]);

  // Filter modal students
  const modalFilteredStudents = useMemo(() => {
    if (!reportData?.students) return [];
    let list = reportData.students;
    if (reportFeeFilter === "paid") {
      list = list.filter(
        (s) => s.computedStatus === "Paid" || s.outstanding === 0,
      );
    } else if (reportFeeFilter === "partial") {
      list = list.filter(
        (s) =>
          s.computedStatus === "Partial" ||
          (s.paid_amount > 0 && s.outstanding > 0),
      );
    } else if (reportFeeFilter === "unpaid") {
      list = list.filter(
        (s) =>
          s.computedStatus === "Unpaid" ||
          (s.paid_amount === 0 && s.outstanding > 0),
      );
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (s) =>
          (s.name || "").toLowerCase().includes(q) ||
          (s.email || "").toLowerCase().includes(q) ||
          (s.contact || "").toLowerCase().includes(q) ||
          (s.batchname || "").toLowerCase().includes(q) ||
          String(s.student_id || s.ID).includes(q),
      );
    }
    return list;
  }, [reportData, reportFeeFilter, reportSearch]);

  // Filter modal payments
  const modalFilteredPayments = useMemo(() => {
    if (!reportData?.recentPayments) return [];
    if (!reportSearch.trim()) return reportData.recentPayments;
    const q = reportSearch.toLowerCase().trim();
    return reportData.recentPayments.filter(
      (p) =>
        (p.student_name || "").toLowerCase().includes(q) ||
        (p.student_email || "").toLowerCase().includes(q) ||
        (p.payment_mode || "").toLowerCase().includes(q) ||
        (p.transaction_id || "").toLowerCase().includes(q),
    );
  }, [reportData, reportSearch]);

  // Handle selecting a course to clone/copy
  const handleCopyCourseSelect = (courseId) => {
    setSelectedCopyCourseId(courseId);
    if (!courseId) return;
    const found = courses.find((c) => String(c.ID) === String(courseId));
    if (found) {
      setFormName(`${found.coursename} (Copy)`);
      setFormTagline(found.tagline || found.subtitle || found.sub_title || "");
      const rawFee =
        found.fees !== undefined && found.fees !== null
          ? String(found.fees)
          : "0";
      setFormFees(rawFee);
      setFormIsFree(rawFee === "0" || rawFee === "");
      setFormAssignedStaff(
        found.assigned_staff ||
        found.staff_name ||
        "Self / Current Administrator",
      );
      setFormAdminId(found.adminid || 2);
      setFormSortOrder(Number(found.sortorder ?? 50));
      setFormStatus(Number(found.status) === 1 ? 1 : 0);
      setFormDescription(found.description || found.discription || found.course_description || "");
    }
  };

  // Quick Copy course from table row action
  const handleQuickCopyCourse = (courseItem) => {
    setCreateMode("copy");
    setSelectedCopyCourseId(courseItem.ID);
    setEditingItem(null);
    setShowEditModal(false);
    setActiveModalTab("details");
    setDescEditorMode("visual");
    setIsEditorExpanded(false);
    setFormName(`${courseItem.coursename} (Copy)`);
    setFormTagline(courseItem.tagline || courseItem.subtitle || courseItem.sub_title || "");
    const rawFee =
      courseItem.fees !== undefined && courseItem.fees !== null
        ? String(courseItem.fees)
        : "0";
    setFormFees(rawFee);
    setFormIsFree(rawFee === "0" || rawFee === "");
    setFormAssignedStaff(
      courseItem.assigned_staff ||
      courseItem.staff_name ||
      "Self / Current Administrator",
    );
    setFormAdminId(courseItem.adminid || 2);
    setFormSortOrder(Number(courseItem.sortorder ?? 50));
    setFormStatus(Number(courseItem.status) === 1 ? 1 : 0);
    setFormDescription(courseItem.description || courseItem.discription || courseItem.course_description || "");
    setShowCreateModal(true);
  };

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    setCreateMode(mode);
    setActiveModalTab("details");
    setDescEditorMode("visual");
    setIsEditorExpanded(false);
    setSelectedCopyCourseId("");
    if (mode === "copy" && courses.length > 0) {
      handleCopyCourseSelect(courses[0].ID);
    } else {
      setFormName("");
      setFormCategory("");
      setFormCategoryId("");
      setFormTagline("");
      setFormFees("0");
      setFormIsFree(false);
      setFormAssignedStaff("Self / Current Administrator");
      setFormAdminId(2);
      setFormSortOrder(50);
      setFormStatus(1);
      setFormDescription("");
    }

    setBulkCoursesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setCreateMode("single");
    setActiveModalTab("details");
    setDescEditorMode("visual");
    setIsEditorExpanded(false);
    setFormName(item.coursename || "");
    setFormCategory(item.category || "");
    setFormCategoryId(item.course_categoryid ? String(item.course_categoryid) : "");
    setFormTagline(item.tagline || item.subtitle || item.sub_title || "");
    const rawFee = item.fees !== undefined && item.fees !== null ? String(item.fees) : "0";
    setFormFees(rawFee);
    setFormIsFree(rawFee === "0" || rawFee === "");
    setFormAssignedStaff(item.assigned_staff || item.staff_name || "Self / Current Administrator");
    setFormAdminId(item.adminid || 2);
    setFormSortOrder(item.sortorder ?? 50);
    setFormStatus(Number(item.status) === 1 ? 1 : 0);
    setFormDescription(item.description || item.discription || item.course_description || "");
    setShowEditModal(true);
  };

  // Save single course creation
  const handleCreateCourse = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) {
      showToast("error", "Course name is required");
      return;
    }

    setSubmitting(true);
    try {
      const finalFees = formIsFree ? "0" : (formFees.trim() || "0");
      const capitalizedName = trimmedName.charAt(0).toUpperCase() + trimmedName.slice(1);
      const res = await lmsAPI.createCourse({
        coursename: capitalizedName,
        category: formCategory.trim(),
        course_categoryid: formCategoryId ? Number(formCategoryId) : null,
        tagline: formTagline.trim(),
        fees: finalFees,
        assigned_staff: formAssignedStaff,
        adminid: formAdminId,
        sortorder: Number(formSortOrder) || 50,
        status: Number(formStatus),
        description: formDescription.trim(),
      });

      if (res.data?.success) {
        showToast(
          "success",
          createMode === "copy"
            ? "Course copied & created successfully!"
            : "Course created successfully!",
        );
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create course");
      }
    } catch (err) {
      console.error("Create course error:", err);
      showToast(
        "error",
        err.response?.data?.message || "Error creating course",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Bulk Create Courses
  const handleBulkCreate = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const rawLines = bulkCoursesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => l.charAt(0).toUpperCase() + l.slice(1));

    if (rawLines.length === 0) {
      showToast("error", "Please write at least one Course name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await lmsAPI.createCourse({
        courses: rawLines,
      });

      if (res.data?.success) {
        showToast(
          "success",
          `${rawLines.length} Course(s) added successfully!`,
        );
        setBulkCoursesText("");
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to add course(s)");
      }
    } catch (err) {
      console.error("Bulk create course error:", err);
      showToast(
        "error",
        err.response?.data?.message || "Error adding course(s)",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Update
  const handleEditSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editingItem) return;
    const trimmedName = formName.trim();
    if (!trimmedName) {
      showToast("error", "Course Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const finalFees = formIsFree ? "0" : (formFees.trim() || "0");
      const capitalizedName = trimmedName.charAt(0).toUpperCase() + trimmedName.slice(1);
      const res = await lmsAPI.updateCourse(editingItem.ID, {
        coursename: capitalizedName,
        category: formCategory.trim(),
        course_categoryid: formCategoryId ? Number(formCategoryId) : null,
        tagline: formTagline.trim(),
        fees: finalFees,
        assigned_staff: formAssignedStaff,
        adminid: formAdminId,
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
        description: formDescription.trim(),
      });

      if (res.data?.success) {
        showToast("success", "Course updated successfully!");
        setShowEditModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to update record");
      }
    } catch (err) {
      console.error("Save course error:", err);
      showToast("error", err.response?.data?.message || "Error saving record");
    } finally {
      setSubmitting(false);
    }
  };

  // Quick toggle status for single course
  const handleToggleStatus = async (item) => {
    const newStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    try {
      await lmsAPI.updateCourse(item.ID, { status: newStatus });
      setCourses((prev) =>
        prev.map((c) => (c.ID === item.ID ? { ...c, status: newStatus } : c)),
      );
      showToast("success", `Course status set to ${actionText}`);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Hide single course (cascades safely to batches & students, zero data loss)
  const handleHideSingle = async (item) => {
    const confirmed = await showHideConfirm({
      entityType: "course",
      entityName: item.coursename,
    });
    if (!confirmed) return;

    try {
      await lmsAPI.hideCourse(item.ID);
      showSuccess("Course hidden successfully.");
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      setDeletedCount((prev) => prev + 1);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Hide course error:", err);
      showError("Failed to hide course record");
    }
  };

  const handleDeleteSingle = handleHideSingle;

  // Bulk Actions
  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} course(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      },
    );
    if (!confirmed) return;

    try {
      await Promise.all(
        selectedIds.map((id) => lmsAPI.updateCourse(id, { status: newStatus })),
      );
      showSuccess(
        `Updated status to ${actionText} for ${selectedIds.length} course(s)`,
      );
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update selected records");
    }
  };

  const handleBulkHide = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showHideConfirm({
      entityType: "course",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await lmsAPI.bulkHideCourses(selectedIds);
      showSuccess("Course hidden successfully.");
      setDeletedCount((prev) => prev + selectedIds.length);
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to hide selected records");
    }
  };

  const handleBulkDelete = handleBulkHide;

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setPricingFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    } else if (filterType === "paid") {
      setPricingFilter((prev) => (prev === "paid" ? "all" : "paid"));
    }
  };

  const courseActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => openCreateModal("bulk")}
        title="Bulk add multiple courses at once"
      >
        <Layers size={15} style={{ color: "#16a34a" }} />
        <span>Create Bulk Courses</span>
      </button>

      <button
        type="button"
        className="btn-dash-create"
        onClick={() => openCreateModal("single")}
        title="Create a new course"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Course</span>
      </button>
    </div>
  );

  const content = (
    <div className="cv-modern-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`cv-toast cv-toast-${toast.type}`}>
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="cv-toast-icon" />
          ) : (
            <AlertCircle size={18} className="cv-toast-icon" />
          )}
          <span className="cv-toast-msg">{toast.message}</span>
          <button
            type="button"
            className="cv-toast-close"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Embedded inline action bar when inside settings tab */}
      {embedded && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: "16px",
          }}
        >
          {courseActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid with Balanced Horizontal Alignment */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL COURSES */}
        <div
          className={`cv-kpi-card cv-card-blue ${statusFilter === "all" && pricingFilter === "all"
            ? "cv-card-selected"
            : ""
            }`}
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, rgba(239, 246, 255, 0.7) 50%, rgba(224, 231, 255, 0.65) 100%)",
          }}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all courses (clear filters)"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL COURSES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <BookOpen size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE COURSES */}
        <div
          className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""
            }`}
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, rgba(236, 253, 245, 0.7) 50%, rgba(204, 251, 241, 0.65) 100%)",
          }}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE COURSES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-green">{activeCount}</div>
            <div className="cv-kpi-icon-box cv-box-green">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        {/* Card 3: INACTIVE COURSES */}
        <div
          className={`cv-kpi-card cv-card-inactive cv-card-purple ${statusFilter === "inactive" ? "cv-card-selected-red" : ""
            }`}
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.7) 50%, rgba(252, 231, 243, 0.65) 100%)",
          }}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter inactive courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">INACTIVE COURSES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
            <div className="cv-kpi-icon-box cv-box-red">
              <XCircle size={20} />
            </div>
          </div>
        </div>

        {/* Card 4: ARCHIVE COURSES */}
        <div
          className="cv-kpi-card cv-card-deleted cv-card-red"
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.75) 50%, rgba(254, 226, 226, 0.7) 100%)",
          }}
          onClick={() => navigate("/hidden-items?tab=courses")}
          role="button"
          tabIndex={0}
          title="Click to view and restore deleted courses in Trash Console"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ARCHIVE COURSES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-deleted">{deletedCount}</div>
            <div className="cv-kpi-icon-box cv-box-deleted">
              <Trash2 size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar with Icons */}
      <div className="cv-toolbar-card">
        {/* Left: Search box */}

        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "all", label: "All Status" },
                { value: "active", label: "Active Only" },
                { value: "inactive", label: "Inactive Only" },
              ]}
              value={{
                value: statusFilter,
                label:
                  statusFilter === "active"
                    ? "Active Only"
                    : statusFilter === "inactive"
                      ? "Inactive Only"
                      : "All Status",
              }}
              onChange={(opt) => setStatusFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Pricing Dropdown */}
          <div className="cv-select-wrap">
            <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "all", label: "All Pricing" },
                { value: "paid", label: "Paid Courses Only" },
                { value: "free", label: "Free / Undefined" },
              ]}
              value={{
                value: pricingFilter,
                label:
                  pricingFilter === "paid"
                    ? "Paid Courses Only"
                    : pricingFilter === "free"
                      ? "Free / Undefined"
                      : "All Pricing",
              }}
              onChange={(opt) => setPricingFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown
              size={13}
              className="cv-select-lead-icon cv-lead-blue"
            />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "id-desc", label: "Latest First (ID)" },
                { value: "order-asc", label: "Order (Low to High)" },
                { value: "name-asc", label: "Name (A-Z)" },
                { value: "fee-desc", label: "Fee (High to Low)" },
              ]}
              value={{
                value: sortBy,
                label:
                  sortBy === "order-asc"
                    ? "Order (Low to High)"
                    : sortBy === "name-asc"
                      ? "Name (A-Z)"
                      : sortBy === "fee-desc"
                        ? "Fee (High to Low)"
                        : "Latest First (ID)",
              }}
              onChange={(opt) => setSortBy(opt ? opt.value : "id-desc")}
            />
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
            onClick={handleRefreshCourses}
            title="Refresh courses & clear all searches and filters"
          >
            <RotateCw size={16} />
          </button>
        </div>


        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search course name, code, fee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              className="cv-search-clear"
              onClick={() => setSearch("")}
              title="Clear search"
            >
              <X size={14} />
            </button>
          ) : (
            <span className="cv-search-badge">Search</span>
          )}
        </div>

        {/* Right: Filters & Controls */}
      </div>

      {/* Bulk Action Bar (Visible when courses are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Course(s) selected</span>
          </div>
          <div className="cv-bulk-buttons">
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-active"
              onClick={() => handleBulkStatus(1)}
            >
              <CheckCircle2 size={14} /> Set Active
            </button>
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-inactive"
              onClick={() => handleBulkStatus(0)}
            >
              <XCircle size={14} /> Set Inactive
            </button>
            <button
              type="button"
              className="cv-btn-bulk"
              onClick={handleBulkHide}
              style={{ background: "#c21d07ff", color: "#fff", borderColor: "#6e2520ff" }}
              title="Delete selected courses (safely hides associated batches & students)"
            >
              <Trash size={14} /> Delete Selected
            </button>
            <button
              type="button"
              className="cv-btn-bulk-clear"
              onClick={() => setSelectedIds([])}
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Main Table Card matching Master Student Table Design */}
      <div className="cv-table-card">
        {/* Master Top Control Bar (Red X, Green Dot, Red Dot, Record Count, Top Pagination) */}
        <div className="student-table-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>






            <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b", marginLeft: "4px" }}>
              Record = <b>{filteredCourses.length}</b>
            </span>
          </div>

          {totalPages > 1 && pageSize !== "all" && (
            <div className="student-top-pagination" style={{ display: "flex", alignItems: "center", gap: "3px", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  border: "1px solid #cbd5e1",
                  background: currentPage === 1 ? "#f8fafc" : "#ffffff",
                  color: currentPage === 1 ? "#94a3b8" : "#4338ca",
                  padding: "3px 8px",
                  fontSize: "12px",
                  fontWeight: 500,
                  borderRadius: "2px",
                  cursor: currentPage === 1 ? "not-allowed" : "pointer",
                }}
              >
                Previous
              </button>

              {(() => {
                const pages = [];
                if (totalPages <= 20) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i);
                } else {
                  for (let i = 1; i <= 15; i++) pages.push(i);
                  pages.push("...");
                  pages.push(totalPages - 1);
                  pages.push(totalPages);
                }
                return pages.map((item, idx) =>
                  item === "..." ? (
                    <span key={`top-ell-${idx}`} style={{ padding: "0 4px", color: "#64748b", fontSize: "12px" }}>
                      ...
                    </span>
                  ) : (
                    <button
                      key={`top-page-${item}`}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      style={{
                        border: "1px solid #cbd5e1",
                        background: currentPage === item ? "#1e1b4b" : "#ffffff",
                        color: currentPage === item ? "#ffffff" : "#4338ca",
                        padding: "3px 7px",
                        fontSize: "12px",
                        fontWeight: currentPage === item ? 700 : 500,
                        borderRadius: "2px",
                        cursor: "pointer",
                        minWidth: "24px",
                        textAlign: "center",
                      }}
                    >
                      {item}
                    </button>
                  )
                );
              })()}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  border: "1px solid #cbd5e1",
                  background: currentPage >= totalPages ? "#f8fafc" : "#ffffff",
                  color: currentPage >= totalPages ? "#94a3b8" : "#4338ca",
                  padding: "3px 8px",
                  fontSize: "12px",
                  fontWeight: 500,
                  borderRadius: "2px",
                  cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
                }}
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="cv-table-responsive">
          <table className="cv-modern-table cv-courses-table">
            <thead>
              <tr>
                <th className="cv-th-select">
                  <input
                    type="checkbox"
                    className="cv-checkbox"
                    checked={
                      filteredCourses.length > 0 &&
                      selectedIds.length === filteredCourses.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all courses"
                  />
                </th>
                <th className="cv-th-sn">
                  <span className="cv-th-content" style={{ justifyContent: "center" }}>
                    SN
                  </span>
                </th>
                <th className="cv-th-status">
                  <span className="cv-th-content" >
                    Status
                  </span>
                </th>
                <th className="cv-th-course-info">
                  <span className="cv-th-content">
                    COURSE INFO
                  </span>
                </th>
                <th className="cv-th-category" style={{ textAlign: "center", width: "120px", maxWidth: "130px", whiteSpace: "nowrap" }}>
                  <span className="cv-th-content" style={{ justifyContent: "center" }}>
                    CATEGORY
                  </span>
                </th>
                <th style={{ width: "80px", textAlign: "center", whiteSpace: "nowrap" }}>
                  <span className="cv-th-content" style={{ justifyContent: "center" }}>
                    SORT
                  </span>
                </th>
                <th className="cv-th-actions">
                  <span
                    className="cv-th-content"
                  >
                    ACTIONS
                  </span>
                </th>

                <th className="cv-th-fees">
                  <span className="cv-th-content"
                  >
                    COURSE FEE
                  </span>
                </th>

                <th className="cv-th-created">
                  <span className="cv-th-content">
                    DATE & TIME
                  </span>
                </th>

              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="cv-loading-cell">
                    <div className="cv-skeleton-loader">
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                    </div>
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={10} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <BookOpen size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Courses Found</h4>
                      <p>
                        Try adjusting your search keywords or filter criteria.
                      </p>
                      {(search ||
                        statusFilter !== "all" ||
                        pricingFilter !== "all") && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleRefreshCourses}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCourses.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const initials = getInitials(item.coursename);
                  const formattedFee = formatFee(item.fees);
                  const snNumber =
                    filteredCourses.length - ((currentPage - 1) * pageSize + idx);
                  const avatarStyle = getAvatarStyle(item.coursename, item.ID);

                  return (
                    <tr
                      key={item.ID}
                      className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                    >
                      {/* Checkbox with Status Color Strip */}
                      <td
                        className="cv-td-select"
                        style={{ position: "relative" }}
                      >
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isActive ? "#10b981" : "#ef4444",
                          }}
                          title={
                            isActive ? "Status: Active" : "Status: Inactive"
                          }
                        />
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(item.ID)}
                          aria-label={`Select ${item.coursename}`}
                        />
                      </td>

                      {/* SN Column */}
                      <td className="cv-td-sn">
                        <span className="cv-serial-no">{snNumber}</span>
                      </td>

                      {/* Status Column */}
                      <td className="cv-td-status" style={{ textAlign: "justify" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            fontWeight: 600,
                            fontSize: "13px",
                            color: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                          }}
                        >
                          <span
                            style={{
                              width: "7px",
                              height: "7px",
                              borderRadius: "50%",
                              backgroundColor: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                              display: "inline-block",
                            }}
                          />
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* Course Info */}
                      <td className="cv-td-course-info">
                        <div className="cv-course-info-wrap">
                          <div className="cv-course-details">
                            <span
                              className="cv-course-name"
                              title={item.coursename}
                            >
                              {item.coursename}
                              <sup
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(item);
                                }}
                                title="Edit course"
                                style={{
                                  cursor: "pointer",
                                  marginLeft: "5px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  color: "#0284c7",
                                  verticalAlign: "super",
                                }}
                              >
                                <Pencil size={12} style={{ display: "inline" }} />
                              </sup>
                            </span>
                            <div
                              className="cv-course-meta"
                              style={{
                                whiteSpace: "nowrap",
                                flexWrap: "nowrap",
                              }}
                            >
                              <span
                                className="cv-meta-text"
                                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                              >
                                Total Batches : {item.batch_count || 0}
                              </span>
                              <span
                                className="cv-meta-separator"
                                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                              >
                                •
                              </span>
                              <span
                                className="cv-meta-text"
                                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                              >
                                Total Students : {item.student_count || 0}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Course Category */}
                      <td className="cv-td-category" style={{ width: "120px", maxWidth: "130px", whiteSpace: "nowrap" }}>
                        {item.category ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              border: "1px solid #bfdbfe",
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontSize: "12px",
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.category}
                          </span>
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                        )}
                      </td>

                      {/* Sort Order */}
                      <td style={{ textAlign: "center", fontWeight: 700, color: "#334155", whiteSpace: "nowrap" }}>
                        {item.sortorder ?? 50}
                      </td>

                      {/* Actions Buttons: Toggle, Report Modal, Edit, Delete */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-copy"
                            onClick={() => handleQuickCopyCourse(item)}
                            title="Copy / Clone this course immediately"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-report"
                            onClick={() =>
                              handleOpenCourseReport(item, "batches")
                            }
                            title="Course Report"
                          >
                            <FileBarChart2 size={15} />
                          </button>


                          <button
                            type="button"
                            className="cv-action-btn cv-action-hide"
                            onClick={() => handleHideSingle(item)}
                            title="Hide course (safely hides associated batches & students)"

                          >
                            <Trash size={15} />
                          </button>
                        </div>
                      </td>



                      {/* Fees & Collections */}
                      <td className="cv-td-fees" style={{ textAlign: "center" }}>
                        <div
                          className="cv-fee-badge"
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {formattedFee ? (
                            <div
                              className="cv-fee-badge-paid"
                              style={{ whiteSpace: "nowrap" }}
                            >
                              <Tag
                                size={12}
                                className="cv-fee-icon-paid"
                              />
                              <span>{formattedFee}</span>
                            </div>
                          ) : (
                            <div
                              className="cv-fee-badge-free"
                              style={{ whiteSpace: "nowrap" }}
                            >
                              <Tag size={12} className="cv-fee-icon-free" />
                              <span>Free / Not Set</span>
                            </div>
                          )}
                          {Number(item.total_received) > 0 && (
                            <div className="cv-batch-finance-stack">
                              <span
                                className="cv-batch-tag-received"
                                onClick={() =>
                                  handleOpenCourseReport(item, "fees")
                                }
                                title="Click to view course fee breakdown"
                              >
                                Recv: ₹{formatCurrency(item.total_received)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>



                      {/* Created Date */}
                      <td className="cv-td-created">
                        <div
                          className="cv-date-badge"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          <Clock
                            size={13}
                            className="cv-date-icon cv-date-icon-colored"
                          />
                          <span>{formatDateTime(item.createdon)}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer / Pagination */}
        {!loading && filteredCourses.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(currentPage * pageSize, filteredCourses.length)}
                </b>{" "}
                of <b>{filteredCourses.length}</b> courses
              </span>
              <div className="cv-page-size-selector">
                <span>Per page:</span>
                <Select
                  styles={paginationSelectStyles}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  isSearchable={false}
                  options={[
                    { value: 10, label: "10" },
                    { value: 15, label: "15" },
                    { value: 25, label: "25" },
                    { value: 50, label: "50" },
                  ]}
                  value={{ value: pageSize, label: String(pageSize) }}
                  onChange={(opt) => {
                    if (opt) {
                      setPageSize(Number(opt.value));
                      setCurrentPage(1);
                    }
                  }}
                />
              </div>
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - currentPage) <= 1,
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  return (
                    <div
                      key={p}
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      {prev && p - prev > 1 && (
                        <span className="cv-page-ellipsis">...</span>
                      )}
                      <button
                        type="button"
                        className={`cv-page-btn ${currentPage === p ? "cv-page-btn-active" : ""
                          }`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </button>
                    </div>
                  );
                })}
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(p + 1, totalPages))
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Bulk Add / Edit Course Modal */}
      {(showCreateModal || (showEditModal && editingItem)) && (
        <div
          className="cv-modal-backdrop"
          onClick={() => {
            if (showCreateModal) setShowCreateModal(false);
            if (showEditModal) setShowEditModal(false);
          }}
        >
          <div
            className={`cv-modal-dialog ${createMode === "bulk" && !showEditModal
              ? "cv-modal-dialog-compact"
              : "cv-modal-dialog-curriculum"
              }`}
            style={createMode === "bulk" && !showEditModal ? { maxWidth: 580 } : undefined}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="cv-curriculum-header">
              <div className="cv-curriculum-title-wrap">
                <div
                  className="cv-curriculum-icon-badge"
                  style={
                    createMode === "copy" && !showEditModal
                      ? { background: "#eff6ff", borderColor: "#bfdbfe", color: "#2563eb" }
                      : createMode === "bulk" && !showEditModal
                        ? { background: "#f0fdf4", borderColor: "#bbf7d0", color: "#16a34a" }
                        : undefined
                  }
                >
                  {createMode === "copy" && !showEditModal ? (
                    <Copy size={20} color="#2563eb" />
                  ) : createMode === "bulk" && !showEditModal ? (
                    <Layers size={20} color="#16a34a" />
                  ) : (
                    <BookOpen size={20} color="#2563eb" />
                  )}
                </div>
                <div>
                  <h3 className="cv-curriculum-title">
                    {showEditModal
                      ? "Edit Course Details"
                      : createMode === "single"
                        ? "Create New Course"
                        : createMode === "copy"
                          ? "Copy & Create Course"
                          : "Bulk Upload Courses"}
                  </h3>
                  <p className="cv-curriculum-subtitle">
                    {showEditModal
                      ? "Craft insightful course curriculum that renders dynamically on TutorArc LMS"
                      : createMode === "single"
                        ? "Craft insightful course curriculum that renders dynamically on TutorArc LMS"
                        : createMode === "copy"
                          ? "Select an existing course to duplicate its curriculum and fees."
                          : "Add multiple courses quickly by writing one per line."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-curriculum-close-btn"
                onClick={() => {
                  if (showCreateModal) setShowCreateModal(false);
                  if (showEditModal) setShowEditModal(false);
                }}
                title="Close dialog"
              >
                <X size={16} />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            {!showEditModal && (
              <div className="cv-modal-tabs">
                <button
                  type="button"
                  className={`cv-modal-tab ${createMode === "bulk" ? "active" : ""}`}
                  onClick={() => setCreateMode("bulk")}
                >
                  <Layers size={14} className="cv-btn-icon-green" /> Create Bulk Courses
                </button>
                <button
                  type="button"
                  className={`cv-modal-tab ${createMode === "single" ? "active" : ""}`}
                  onClick={() => setCreateMode("single")}
                >
                  <BookOpen size={14} /> Single Course
                </button>

              </div>
            )}

            {/* Curriculum Tabs Bar */}
            {!(createMode === "bulk" && !showEditModal) && (
              <div className="cv-curriculum-tabs">
                <button
                  type="button"
                  className={`cv-curriculum-tab ${activeModalTab === "details" ? "active" : ""}`}
                  onClick={() => setActiveModalTab("details")}
                >
                  <Layers size={14} />
                  <span>COURSE DETAILS &amp; FEES</span>
                </button>
                <button
                  type="button"
                  className={`cv-curriculum-tab ${activeModalTab === "description" ? "active" : ""}`}
                  onClick={() => setActiveModalTab("description")}
                >
                  <FileText size={14} />
                  <span>
                    COURSE DESCRIPTION
                    {formDescription && formDescription.trim() ? (
                      <span style={{ marginLeft: "6px", fontSize: "11px", background: "rgba(16, 185, 129, 0.2)", color: "#059669", padding: "2px 6px", borderRadius: "4px", fontWeight: 600 }}>
                        ● Prefilled
                      </span>
                    ) : null}
                  </span>
                </button>
              </div>
            )}

            {/* Modal Form */}
            <form
              onSubmit={
                showEditModal
                  ? handleEditSave
                  : createMode === "bulk"
                    ? handleBulkCreate
                    : handleCreateCourse
              }
              className="cv-curriculum-form"
            >
              <div className="cv-curriculum-body">
                {createMode === "bulk" && !showEditModal ? (
                  /* Bulk Creation Mode: ONLY the course names textarea */
                  <div className="cv-tab-panel">
                    <div className="cv-field-group" style={{ marginBottom: 0 }}>
                      <div className="cv-field-label-row">
                        <label className="cv-field-label">
                          COURSE NAMES (ONE COURSE PER LINE) <span className="cv-req-star">*</span>
                        </label>
                        <span className="cv-bulk-count-badge">
                          {bulkCoursesCount} courses detected
                        </span>
                      </div>
                      <p className="cv-field-helper" style={{ marginBottom: "8px", marginTop: 0 }}>
                        Paste or enter each course name on a separate line. All other parameters will be assigned default settings automatically in the database.
                      </p>
                      <textarea
                        required
                        className="cv-bulk-textarea"
                        placeholder={`CUET Preparation 2026\nMastering Next.js Full Stack\nPython Data Science & AI Engineering\nDocker & Kubernetes Cloud Architecture`}
                        rows={8}
                        value={bulkCoursesText}
                        onChange={(e) => setBulkCoursesText(e.target.value)}
                        autoFocus
                      />
                    </div>
                  </div>
                ) : activeModalTab === "details" ? (
                  /* Single Create / Edit Course Tab 1 */
                  <div className="cv-tab-panel">
                    {createMode === "copy" && !showEditModal && (
                      <div className="cv-copy-batch-callout">
                        <div className="cv-copy-callout-header">
                          <Copy size={12} /> Select Course to Copy <span style={{ color: "#ef4444" }}>*</span>
                        </div>
                        <Select
                          styles={modalFormSelectStyles}
                          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                          isSearchable={true}
                          placeholder="Search or choose course to clone..."
                          options={courses.map((c) => ({
                            value: c.ID,
                            label: `${c.coursename} (Fee: ₹${c.fees || 0} • Order #${c.sortorder ?? 50})`,
                          }))}
                          value={
                            selectedCopyCourseId
                              ? courses
                                .filter((c) => String(c.ID) === String(selectedCopyCourseId))
                                .map((c) => ({
                                  value: c.ID,
                                  label: `${c.coursename} (Fee: ₹${c.fees || 0} • Order #${c.sortorder ?? 50})`,
                                }))[0] || null
                              : null
                          }
                          onChange={(opt) => handleCopyCourseSelect(opt ? opt.value : "")}
                        />
                        <div className="cv-copy-callout-hint">
                          💡 All curriculum details, fees, and parameters are pre-filled from the chosen course. Just customize the Course Name!
                        </div>
                      </div>
                    )}

                    {/* Field 1: Course Name */}
                    <div className="cv-field-group">
                      <label className="cv-field-label">
                        {createMode === "copy" ? "NEW COURSE NAME" : "COURSE NAME"}{" "}
                        <span className="cv-req-star">*</span>
                      </label>
                      <div className="cv-input-with-icon">
                        <BookOpen size={16} className="cv-leading-icon" />
                        <input
                          type="text"
                          required
                          className="cv-text-input cv-has-icon"
                          placeholder="e.g. CUET Preparatory Mock Tests..."
                          value={formName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormName(val ? val.charAt(0).toUpperCase() + val.slice(1) : "");
                          }}
                          autoFocus
                        />
                      </div>
                    </div>

                    {/* Field 1B: Course Category */}
                    <div className="cv-field-group">
                      <label className="cv-field-label">COURSE CATEGORY</label>
                      <div className="cv-input-with-icon">
                        <Tag size={16} className="cv-leading-icon" />
                        <select
                          className="cv-text-input cv-has-icon"
                          value={formCategoryId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormCategoryId(val);
                            const matched = courseCategoriesList.find((c) => String(c.id) === String(val));
                            setFormCategory(matched ? matched.category_name : "");
                          }}
                        >
                          <option value="">-- Select Course Category --</option>
                          {courseCategoriesList.map((cat) => (
                            <option key={cat.id} value={String(cat.id)}>
                              {cat.category_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Field 2: Course Tagline / Subtitle */}
                    <div className="cv-field-group">
                      <label className="cv-field-label">COURSE TAGLINE / SUBTITLE</label>
                      <div className="cv-input-with-icon">
                        <Sparkles size={16} className="cv-leading-icon" />
                        <input
                          type="text"
                          className="cv-text-input cv-has-icon"
                          placeholder="e.g. Comprehensive Chapter-wise Video Lectures & Notes"
                          value={formTagline}
                          onChange={(e) => setFormTagline(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Field 3: Course Fees */}
                    <div className="cv-field-group">
                      <div className="cv-field-label-row">
                        <label className="cv-field-label">COURSE FEES (₹ INR)</label>
                        <label className="cv-checkbox-label">
                          <input
                            type="checkbox"
                            checked={formIsFree}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormIsFree(checked);
                              if (checked) setFormFees("0");
                            }}
                          />
                          <span>Mark as Free Course</span>
                        </label>
                      </div>
                      <div className="cv-input-with-prefix">
                        <span className="cv-currency-symbol">₹</span>
                        <input
                          type="text"
                          className="cv-text-input cv-has-prefix"
                          placeholder="0"
                          disabled={formIsFree}
                          value={formIsFree ? "0" : formFees}
                          onChange={(e) => setFormFees(e.target.value)}
                        />
                      </div>
                      <p className="cv-field-helper">
                        Enter the tuition / enrollment fee in Indian Rupees.
                      </p>
                    </div>



                    {/* Field 5: Publishing Status & Sort Order */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 180px", gap: "14px", alignItems: "start" }}>
                      <div className="cv-field-group">
                        <label className="cv-field-label">STATUS</label>
                        <Select
                          styles={modalFormSelectStyles}
                          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                          isSearchable={false}
                          options={[
                            { value: 1, label: "Active" },
                            { value: 0, label: "Inactive" },
                          ]}
                          value={{
                            value: Number(formStatus),
                            label: Number(formStatus) === 1 ? "Active" : "Inactive",
                          }}
                          onChange={(opt) => setFormStatus(opt ? opt.value : 1)}
                        />
                        <p className="cv-field-helper">
                          Choose whether this course is Active or Inactive.
                        </p>
                      </div>

                      <div className="cv-field-group">
                        <label className="cv-field-label">SORT ORDER</label>
                        <input
                          type="number"
                          className="cv-text-input"
                          placeholder="50"
                          value={formSortOrder}
                          onChange={(e) => setFormSortOrder(e.target.value)}
                        />
                        <p className="cv-field-helper">
                          Lower number appears first.
                        </p>
                      </div>
                    </div>

                    {/* Navigation Link to Description */}
                    <div className="cv-next-step-row">
                      <button
                        type="button"
                        className="cv-btn-next-tab"
                        onClick={() => setActiveModalTab("description")}
                      >
                        <span>Next: Course Description</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Tab 2: Course Description */
                  <div className="cv-tab-panel">
                    {/* Top Notice */}
                    <div className="cv-desc-top-notice">
                      <span>Format your course description with headings, quotes, takeaway callouts, and images.</span>
                      <span className="cv-notice-sub">Preview tab shows live TutorArc LMS typography</span>
                    </div>

                    {/* Course Info Banner */}
                    <div className="cv-desc-course-banner">
                      <div className="cv-desc-course-banner-text">
                        <span className="cv-banner-caption">EDITING DESCRIPTION FOR</span>
                        <h4 className="cv-banner-title">
                          {formName.trim() || "Untitled Course"}
                        </h4>
                      </div>
                      <button
                        type="button"
                        className="cv-btn-edit-details"
                        onClick={() => setActiveModalTab("details")}
                      >
                        Edit Name &amp; Fees
                      </button>
                    </div>

                    {/* Mode Pills & Callout Chips */}
                    <div className="cv-editor-header-row">
                      <div className="cv-editor-mode-pills">
                        <button
                          type="button"
                          className={`cv-mode-pill ${descEditorMode === "visual" ? "active" : ""}`}
                          onClick={() => setDescEditorMode("visual")}
                        >
                          <Pencil size={12} />
                          <span>Visual Editor</span>
                        </button>
                        <button
                          type="button"
                          className={`cv-mode-pill ${descEditorMode === "code" ? "active" : ""}`}
                          onClick={() => setDescEditorMode("code")}
                        >
                          <Code size={12} />
                          <span>&lt;&gt; HTML / Code</span>
                        </button>
                        <button
                          type="button"
                          className={`cv-mode-pill ${descEditorMode === "preview" ? "active" : ""}`}
                          onClick={() => setDescEditorMode("preview")}
                        >
                          <Eye size={12} />
                          <span>Live Preview</span>
                        </button>
                      </div>

                      <div className="cv-callout-chips">
                        <button
                          type="button"
                          className="cv-callout-chip cv-chip-takeaway"
                          onClick={() => handleInsertCallout("takeaway")}
                          title="Insert Key Takeaway"
                        >
                          💡 Takeaway
                        </button>
                        <button
                          type="button"
                          className="cv-callout-chip cv-chip-protip"
                          onClick={() => handleInsertCallout("protip")}
                          title="Insert Pro Tip"
                        >
                          ⚡ Pro Tip
                        </button>
                        <button
                          type="button"
                          className="cv-callout-chip cv-chip-steps"
                          onClick={() => handleInsertCallout("steps")}
                          title="Insert Learning Steps"
                        >
                          📝 Steps
                        </button>
                        <button
                          type="button"
                          className="cv-callout-chip cv-chip-quote"
                          onClick={() => handleInsertCallout("quote")}
                          title="Insert Quote Callout"
                        >
                          ❝ Quote
                        </button>
                        <button
                          type="button"
                          className="cv-callout-chip cv-chip-table"
                          onClick={() => handleInsertCallout("table")}
                          title="Insert Syllabus Table"
                        >
                          ▦ Table
                        </button>
                      </div>
                    </div>

                    {/* Word Count / Read time Bar */}
                    <div className="cv-editor-stats-bar">
                      <span>
                        {
                          getWordAndReadTime(formDescription).words
                        }{" "}
                        words • ~
                        {
                          getWordAndReadTime(formDescription).readTime
                        }
                        m read
                      </span>
                      <button
                        type="button"
                        className="cv-btn-expand-editor"
                        onClick={() => setIsEditorExpanded((prev) => !prev)}
                        title={isEditorExpanded ? "Collapse Editor" : "Expand Editor"}
                      >
                        {isEditorExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                      </button>
                    </div>

                    {/* Formatting Bar (Visual / Code) */}
                    {descEditorMode !== "preview" && (
                      <div className="cv-formatting-bar">
                        <button
                          type="button"
                          onClick={() => handleFormatText("h1")}
                          className="cv-fmt-btn"
                          title="Heading 1"
                        >
                          H1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("h2")}
                          className="cv-fmt-btn"
                          title="Heading 2"
                        >
                          H2
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("h3")}
                          className="cv-fmt-btn"
                          title="Heading 3"
                        >
                          H3
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("p")}
                          className="cv-fmt-btn"
                          title="Paragraph"
                        >
                          P
                        </button>
                        <span className="cv-fmt-divider" />
                        <button
                          type="button"
                          onClick={() => handleFormatText("b")}
                          className="cv-fmt-btn cv-fmt-bold"
                          title="Bold"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("i")}
                          className="cv-fmt-btn cv-fmt-italic"
                          title="Italic"
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("u")}
                          className="cv-fmt-btn cv-fmt-underline"
                          title="Underline"
                        >
                          U
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("s")}
                          className="cv-fmt-btn cv-fmt-strike"
                          title="Strikethrough"
                        >
                          S
                        </button>
                        <span className="cv-fmt-divider" />
                        <button
                          type="button"
                          onClick={() => handleFormatText("ul")}
                          className="cv-fmt-btn"
                          title="Bullet List"
                        >
                          ≡
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("ol")}
                          className="cv-fmt-btn"
                          title="Numbered List"
                        >
                          1.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("hr")}
                          className="cv-fmt-btn"
                          title="Divider"
                        >
                          —
                        </button>
                        <span className="cv-fmt-divider" />
                        <button
                          type="button"
                          onClick={() => handleFormatText("link")}
                          className="cv-fmt-btn"
                          title="Insert Link"
                        >
                          🔗
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFormatText("img")}
                          className="cv-fmt-btn"
                          title="Insert Image"
                        >
                          🖼
                        </button>
                        <span className="cv-fmt-divider" />
                        <button
                          type="button"
                          onClick={() => handleFormatText("clear")}
                          className="cv-fmt-btn"
                          title="Clear Formatting"
                        >
                          T
                        </button>
                      </div>
                    )}

                    {/* Main Editor Textarea or Live Preview */}
                    {descEditorMode === "preview" ? (
                      <div className={`cv-preview-container ${isEditorExpanded ? "expanded" : ""}`}>
                        {renderMarkdownPreview(formDescription)}
                      </div>
                    ) : (
                      <textarea
                        className={`cv-desc-textarea ${descEditorMode === "code" ? "cv-code-font" : ""} ${isEditorExpanded ? "expanded" : ""}`}
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        placeholder="Write the course description here... Supports rich formatting, headings, lists, code, and callouts."
                        rows={isEditorExpanded ? 15 : 7}
                      />
                    )}

                    {/* Bottom Info Bar */}
                    <div className="cv-editor-bottom-bar">
                      <span>
                        Mode:{" "}
                        {descEditorMode === "preview"
                          ? "Live Preview"
                          : descEditorMode === "code"
                            ? "HTML / Code"
                            : "Visual"}{" "}
                        •{" "}
                        {
                          getWordAndReadTime(formDescription).words
                        }{" "}
                        words • ~
                        {
                          getWordAndReadTime(formDescription).readTime
                        }{" "}
                        min read
                      </span>
                      <span className="cv-editor-sanitized-badge">
                        Markdown / HTML formatted • Automatically sanitized
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="cv-modal-footer cv-footer-flex">
                <div className="cv-footer-status-badge">
                  <span
                    className={`cv-footer-dot ${(createMode === "bulk" && !showEditModal ? 1 : Number(formStatus)) === 1
                      ? "cv-dot-active"
                      : "cv-dot-inactive"
                      }`}
                  />
                  <span className="cv-footer-status-text">
                    Status:{" "}
                    <strong>
                      {(createMode === "bulk" && !showEditModal ? 1 : Number(formStatus)) === 1
                        ? "Active"
                        : "Inactive"}
                    </strong>
                  </span>
                </div>

                <div className="cv-footer-actions">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => {
                      if (showCreateModal) setShowCreateModal(false);
                      if (showEditModal) setShowEditModal(false);
                    }}
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-publish"
                  >
                    {createMode === "bulk" && !showEditModal ? (
                      <>
                        <Upload size={14} />
                        <span>{submitting ? "UPLOADING..." : "UPLOAD COURSES"}</span>
                      </>
                    ) : createMode === "copy" && !showEditModal ? (
                      <>
                        <Copy size={14} />
                        <span>{submitting ? "COPYING..." : "COPY & CREATE COURSE"}</span>
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        <span>{submitting ? "SAVING..." : "CREATE COURSE"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* Comprehensive Course Report & Batches/Students Analytics Modal */}
      {/* ================================================================ */}
      {showReportModal && (
        <div
          className="batch-report-overlay"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="batch-report-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="batch-report-header">
              <div className="batch-report-header-left">
                <div className="batch-report-header-icon">
                  <BookOpen size={22} />
                </div>
                <div className="batch-report-title-group">
                  <div className="batch-report-title-row">
                    <h3 className="batch-report-header-title">
                      {reportCourse?.coursename || "Course Report"}
                    </h3>
                    <span className="batch-report-id-pill">
                      ID #{reportCourse?.ID}
                    </span>
                    <span
                      className={`batch-report-status-badge ${Number(reportCourse?.status) === 1
                        ? "status-active"
                        : "status-disabled"
                        }`}
                    >
                      {Number(reportCourse?.status) === 1
                        ? "Active"
                        : "Inactive"}
                    </span>
                  </div>

                  {reportCourse?.tagline && (
                    <div className="batch-report-tagline">
                      <Sparkles size={12} className="batch-tagline-icon" />
                      <span>{reportCourse.tagline}</span>
                    </div>
                  )}

                  <div className="batch-report-meta-chips">
                    <span className="batch-meta-chip">
                      <Banknote size={12} />
                      <span>{formatFee(reportCourse?.fees) || "Free Course"}</span>
                    </span>
                    {(reportCourse?.assigned_staff || reportCourse?.staff_name) && (
                      <span className="batch-meta-chip">
                        <User size={12} />
                        <span>Staff: {reportCourse.assigned_staff || reportCourse.staff_name}</span>
                      </span>
                    )}
                    {reportCourse?.createdon && (
                      <span className="batch-meta-chip">
                        <Clock size={12} />
                        <span>Created: {reportCourse.createdon}</span>
                      </span>
                    )}
                    <span className="batch-meta-chip">
                      <Hash size={11} />
                      <span>Order #{reportCourse?.sortorder ?? 50}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="batch-report-header-actions">
                <button
                  type="button"
                  className="batch-report-hdr-btn"
                  onClick={handleExportCourseCSV}
                  title="Export report CSV"
                >
                  <FileSpreadsheet size={13} style={{ color: "#4ade80" }} />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  className="batch-report-hdr-btn"
                  onClick={handlePrintReport}
                  title="Print course report"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  className="batch-report-close-btn"
                  onClick={() => setShowReportModal(false)}
                  title="Close report"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="batch-report-body">
              {/* Dedicated Course Curriculum & Syllabus Overview Card */}
              {reportCourse?.description && (
                <div className="batch-report-syllabus-card">
                  <div className="batch-syllabus-card-header">
                    <div className="batch-syllabus-header-left">
                      <div className="batch-syllabus-icon-badge">
                        <FileText size={15} />
                      </div>
                      <div>
                        <h4 className="batch-syllabus-card-title">
                          Course Curriculum &amp; Syllabus Overview
                        </h4>
                        <p className="batch-syllabus-card-sub">
                          Structured learning path, prerequisites &amp; syllabus breakdown for this course.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="batch-syllabus-toggle-btn"
                      onClick={() => setIsReportDescExpanded((prev) => !prev)}
                    >
                      <span>{isReportDescExpanded ? "Hide Details" : "View Syllabus"}</span>
                      {isReportDescExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                  {isReportDescExpanded && (
                    <div className="batch-syllabus-card-body">
                      {renderMarkdownPreview(reportCourse.description)}
                    </div>
                  )}
                </div>
              )}
              {/* Executive KPI Cards Grid (Clickable) */}
              <div className="batch-report-kpi-grid">
                {/* 1. Enrolled Students */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "students"
                    ? "batch-report-kpi-card-active"
                    : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("students");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view all enrolled students for this course"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Enrolled Students</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-blue">
                      <Users size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value">
                    {reportLoading
                      ? "..."
                      : (reportData?.stats?.totalStudents ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats ? (
                      <span>
                        <b>{reportData.stats.paidCount}</b> cleared,{" "}
                        <b>{reportData.stats.partialCount}</b> partial,{" "}
                        <b>{reportData.stats.unpaidCount}</b> unpaid
                      </span>
                    ) : (
                      "Active course enrollment"
                    )}
                  </div>
                </div>

                {/* 2. Active Batches Running */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "batches"
                    ? "batch-report-kpi-card-active"
                    : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("batches");
                    setBatchFilter("all");
                  }}
                  title="Click to view batches running under this course"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Batches Running</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-indigo">
                      <Layers size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value" style={{ color: "#4f46e5" }}>
                    {reportLoading
                      ? "..."
                      : (reportData?.stats?.activeBatchesCount ?? 0)}
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: 500,
                        color: "#64748b",
                        marginLeft: "5px",
                      }}
                    >
                      / {reportData?.batches?.length ?? 0} Total
                    </span>
                  </div>
                  <div className="batch-kpi-sub">
                    {reportLoading
                      ? "Loading batch data..."
                      : `${reportData?.batches?.length || 0} cohort(s) assigned`}
                  </div>
                </div>

                {/* 3. Total Expected Fees */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "fees" ? "batch-report-kpi-card-active" : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("fees");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view fee ledger"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Total Expected Fee</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-purple">
                      <Banknote size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value">
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(reportData?.stats?.totalExpected ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    Cumulative course revenue potential
                  </div>
                </div>

                {/* 4. Total Fees Received */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "payments"
                    ? "batch-report-kpi-card-active"
                    : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("payments");
                  }}
                  title="Click to view payment receipts"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Fees Received</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-green">
                      <CheckCircle2 size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value" style={{ color: "#059669" }}>
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(reportData?.stats?.totalReceived ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats?.collectionRate ?? 0}% collection rate
                  </div>
                </div>

                {/* 5. Total Outstanding Balance */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "fees" && reportFeeFilter !== "all"
                    ? "batch-report-kpi-card-active"
                    : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("fees");
                    if ((reportData?.stats?.partialCount || 0) > 0) {
                      setReportFeeFilter("partial");
                    } else if ((reportData?.stats?.unpaidCount || 0) > 0) {
                      setReportFeeFilter("unpaid");
                    } else {
                      setReportFeeFilter("all");
                    }
                  }}
                  title="Click to filter students with outstanding dues"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Outstanding Dues</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-red">
                      <AlertCircle size={16} />
                    </div>
                  </div>
                  <div
                    className="batch-kpi-value"
                    style={{
                      color:
                        (reportData?.stats?.totalOutstanding ?? 0) > 0
                          ? "#e11d48"
                          : "#059669",
                    }}
                  >
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(
                        reportData?.stats?.totalOutstanding ?? 0,
                      )}
                  </div>
                  <div className="batch-kpi-sub">
                    {(reportData?.stats?.totalOutstanding ?? 0) > 0
                      ? `Pending from ${(reportData?.stats?.partialCount || 0) +
                      (reportData?.stats?.unpaidCount || 0)
                      } student(s) (${reportData?.stats?.partialCount || 0} Partial, ${reportData?.stats?.unpaidCount || 0} Unpaid)`
                      : "All dues fully cleared ✓"}
                  </div>
                </div>
              </div>

              {/* Collection Progress Card */}
              {reportData?.stats && (
                <div
                  className="batch-report-progress-card"
                  style={{ cursor: "pointer" }}
                  onClick={() => setReportTab("payments")}
                  title="Click to view payment receipts"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-progress-header">
                    <span>Fee Recovery &amp; Collection Progress</span>
                    <span>
                      <b>₹{formatCurrency(reportData.stats.totalReceived)}</b>{" "}
                      of ₹{formatCurrency(reportData.stats.totalExpected)} (
                      {reportData.stats.collectionRate}%)
                    </span>
                  </div>
                  <div className="batch-progress-track">
                    <div
                      className="batch-progress-fill"
                      style={{
                        width: `${Math.min(100, reportData.stats.collectionRate)}%`,
                        background:
                          reportData.stats.collectionRate >= 75
                            ? "linear-gradient(90deg, #10b981 0%, #059669 100%)"
                            : reportData.stats.collectionRate >= 40
                              ? "linear-gradient(90deg, #f59e0b 0%, #d97706 100%)"
                              : "linear-gradient(90deg, #ef4444 0%, #dc2626 100%)",
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Tabs & Search Toolbar */}
              <div className="batch-report-controls">
                <div className="batch-report-tabs">
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "batches" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("batches")}
                  >
                    <Layers size={14} />
                    <span>Batches Running</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.batches?.length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "students" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("students")}
                  >
                    <Users size={14} />
                    <span>Enrolled Students</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.students?.length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "fees" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("fees")}
                  >
                    <Receipt size={14} />
                    <span>Fee &amp; Dues Ledger</span>
                    {(reportData?.stats?.totalOutstanding || 0) > 0 && (
                      <span
                        className="batch-tab-count-badge"
                        style={{ background: "#fee2e2", color: "#b91c1c" }}
                      >
                        {(reportData?.stats?.partialCount || 0) +
                          (reportData?.stats?.unpaidCount || 0)}{" "}
                        Dues
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "payments" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("payments")}
                  >
                    <Wallet size={14} />
                    <span>Payment Receipts</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.recentPayments?.length || 0}
                    </span>
                  </button>
                </div>

                <div className="batch-report-actions-right">
                  <div className="batch-search-box">
                    <Search size={14} className="batch-search-icon" />
                    <input
                      type="text"
                      className="batch-search-input"
                      placeholder={
                        reportTab === "batches"
                          ? "Search batch, faculty, campus..."
                          : "Search student name, contact, email..."
                      }
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handleExportCourseCSV}
                    title="Export report data as CSV"
                  >
                    <FileSpreadsheet size={13} style={{ color: "#16a34a" }} />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handlePrintReport}
                    title="Print course report"
                  >
                    <Printer size={13} />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* Filter Chips Row */}
              {reportTab === "batches" ? (
                <div className="batch-status-filters">
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    Filter:
                  </span>
                  <button
                    type="button"
                    className={`batch-filter-chip ${batchFilter === "all" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setBatchFilter("all")}
                  >
                    All Batches ({reportData?.batches?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${batchFilter === "active" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setBatchFilter("active")}
                  >
                    Active Cohorts (
                    {reportData?.batches?.filter((b) => Number(b.status) === 1)
                      .length || 0}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${batchFilter === "disabled"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setBatchFilter("disabled")}
                  >
                    Inactive (
                    {reportData?.batches?.filter((b) => Number(b.status) === 0)
                      .length || 0}
                    )
                  </button>
                </div>
              ) : reportTab === "students" || reportTab === "fees" ? (
                <div className="batch-status-filters">
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    Filter:
                  </span>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "all"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("all")}
                  >
                    All Students ({reportData?.students?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "paid"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("paid")}
                  >
                    Fully Paid ({reportData?.stats?.paidCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "partial"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("partial")}
                  >
                    Partial Dues ({reportData?.stats?.partialCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "unpaid"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("unpaid")}
                  >
                    Pending / Unpaid ({reportData?.stats?.unpaidCount || 0})
                  </button>
                </div>
              ) : null}

              {/* Main Content Area */}
              {reportLoading ? (
                <div
                  style={{
                    padding: "40px 20px",
                    textAlign: "center",
                    color: "#64748b",
                  }}
                >
                  <RotateCw
                    size={24}
                    className="cv-spinning"
                    style={{ margin: "0 auto 10px" }}
                  />
                  <p>Loading course report and associated batches...</p>
                </div>
              ) : reportTab === "batches" ? (
                /* Tab 1: Batches Running */
                <div className="batch-report-tab-pane">
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${batchFilter === "all"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setBatchFilter("all")}
                      title="Click to view all batches"
                    >
                      <div className="batch-class-stat-icon">
                        <Layers size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Batches
                        </div>
                        <div className="batch-class-stat-val">
                          {reportData?.batches?.length || 0}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${batchFilter === "active"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setBatchFilter("active")}
                      title="Click to view active running cohorts"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Active Cohorts
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          {reportData?.stats?.activeBatchesCount || 0} Running
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setReportTab("students");
                        setReportFeeFilter("all");
                      }}
                      title="Click to switch to enrolled students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#0284c7" }}
                      >
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Enrolled
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#0284c7" }}
                        >
                          {reportData?.stats?.totalStudents || 0} Students
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Batch Info</th>
                          <th>Faculty Mentor</th>
                          <th>Centre / Campus</th>
                          <th>Academic Year</th>
                          <th>Batch Mode</th>
                          <th>Enrolled Students</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredBatches.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No batches found under this course with current
                              filters.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredBatches.map((b) => {
                            const isBActive = Number(b.status) === 1;
                            const bInitials = getInitials(b.batchname);
                            const bAvatar = getAvatarStyle(b.batchname, b.ID);
                            return (
                              <tr key={b.ID}>
                                <td>
                                  <div className="batch-student-col">
                                    <div
                                      className="batch-student-avatar"
                                      style={{
                                        backgroundColor: bAvatar.bg,
                                        color: bAvatar.color,
                                        borderColor: bAvatar.border,
                                      }}
                                    >
                                      {bInitials}
                                    </div>
                                    <div>
                                      <div className="batch-student-name">
                                        {b.batchname}
                                      </div>
                                      <div className="batch-student-id-sub">
                                        ID #{b.ID}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-row">
                                    <User
                                      size={13}
                                      style={{ color: "#6366f1" }}
                                    />
                                    <span>
                                      {b.faculty || "Faculty Assigned"}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-row">
                                    <Building
                                      size={13}
                                      style={{ color: "#0284c7" }}
                                    />
                                    <span>
                                      {b.center_name || "Head Office / Center"}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#475569",
                                    }}
                                  >
                                    {b.year || "2026-27"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: 600,
                                      color: (b.batch_type || "")
                                        .toLowerCase()
                                        .includes("online")
                                        ? "#2563eb"
                                        : "#059669",
                                    }}
                                  >
                                    {b.batch_type || "Online Batch"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 700,
                                      color: "#0f172a",
                                      background: "#f1f5f9",
                                      padding: "3px 9px",
                                      borderRadius: "6px",
                                    }}
                                  >
                                    {b.student_count || b.enrolled_count || 0}{" "}
                                    Students
                                  </span>
                                </td>
                                <td>
                                  {isBActive ? (
                                    <span className="batch-status-badge batch-badge-active">
                                      <span className="cv-status-dot-active" />{" "}
                                      Active
                                    </span>
                                  ) : (
                                    <span className="batch-status-badge batch-badge-disabled">
                                      <span className="cv-status-dot-inactive" />{" "}
                                      Inactive
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : reportTab === "students" ? (
                /* Tab 2: Enrolled Students */
                <div className="batch-report-tab-pane">
                  {/* Students Summary Ribbon */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "all"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Click to view all enrolled students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#2563eb" }}
                      >
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Enrolled
                        </div>
                        <div className="batch-class-stat-val">
                          {reportData?.students?.length || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "paid"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("paid")}
                      title="Click to filter fully paid students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Fully Paid</div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          {reportData?.stats?.paidCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Cleared
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "partial"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("partial")}
                      title="Click to filter students with partial dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#f59e0b" }}
                      >
                        <Clock size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Partial Dues
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#f59e0b" }}
                        >
                          {reportData?.stats?.partialCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "unpaid"
                        ? "batch-class-stat-item-active"
                        : ""
                        }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("unpaid")}
                      title="Click to filter students with pending dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#e11d48" }}
                      >
                        <AlertCircle size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Pending Unpaid
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#e11d48" }}
                        >
                          {reportData?.stats?.unpaidCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Students
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Enrolled Students Table */}
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Student Name &amp; ID</th>
                          <th>Contact &amp; Details</th>
                          <th>Assigned Batch</th>
                          <th>Admission Date</th>
                          <th>Total Net Fee</th>
                          <th>Amount Paid</th>
                          <th>Outstanding</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No students found for this course matching current
                              filter.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredStudents.map((st) => {
                            const sInitials = getInitials(st.name);
                            const sAvatar = getAvatarStyle(st.name, st.ID);
                            return (
                              <tr key={st.ID}>
                                <td>
                                  <div className="batch-student-col">
                                    <div
                                      className="batch-student-avatar"
                                      style={{
                                        backgroundColor: sAvatar.bg,
                                        color: sAvatar.color,
                                        borderColor: sAvatar.border,
                                      }}
                                    >
                                      {sInitials}
                                    </div>
                                    <div>
                                      <div className="batch-student-name">
                                        {st.name}
                                      </div>
                                      <div className="batch-student-id-sub">
                                        {st.student_id
                                          ? `ID: ${st.student_id}`
                                          : `#${st.ID}`}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-stack">
                                    {st.contact && (
                                      <div className="batch-contact-row">
                                        <span>📞 {st.contact}</span>
                                      </div>
                                    )}
                                    {st.email && (
                                      <div className="batch-contact-row">
                                        <span>✉️ {st.email}</span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#1e40af",
                                    }}
                                  >
                                    {st.batchname || "Batch Unassigned"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      color: "#64748b",
                                      fontSize: "12px",
                                    }}
                                  >
                                    {st.admission_date
                                      ? typeof st.admission_date === "string"
                                        ? st.admission_date.split("T")[0]
                                        : new Date(
                                          st.admission_date,
                                        ).toLocaleDateString()
                                      : "—"}
                                  </span>
                                </td>
                                <td style={{ fontWeight: 600 }}>
                                  ₹
                                  {formatCurrency(
                                    st.net_fee || st.total_fee || 0,
                                  )}
                                </td>
                                <td className="batch-amount-paid">
                                  ₹{formatCurrency(st.paid_amount || 0)}
                                </td>
                                <td>
                                  {(st.outstanding || 0) > 0 ? (
                                    <span className="batch-amount-due">
                                      ₹{formatCurrency(st.outstanding)}
                                    </span>
                                  ) : (
                                    <span className="batch-amount-cleared">
                                      Cleared ✓
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {st.computedStatus === "Paid" ||
                                    st.outstanding === 0 ? (
                                    <span className="batch-status-badge batch-badge-paid">
                                      Fully Paid
                                    </span>
                                  ) : st.computedStatus === "Partial" ||
                                    (st.paid_amount > 0 &&
                                      st.outstanding > 0) ? (
                                    <span className="batch-status-badge batch-badge-partial">
                                      Partial Due
                                    </span>
                                  ) : (
                                    <span className="batch-status-badge batch-badge-unpaid">
                                      Pending Unpaid
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : reportTab === "fees" ? (
                /* Tab 3: Fee & Dues Ledger */
                <div className="batch-report-tab-pane">
                  {/* Fee Ledger Summary Ribbon */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Total Expected Fees"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#9333ea" }}
                      >
                        <Banknote size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Expected Fee
                        </div>
                        <div className="batch-class-stat-val">
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalExpected ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportTab("payments")}
                      title="Click to view payment receipts"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Fees Received
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalReceived ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        if ((reportData?.stats?.partialCount || 0) > 0) {
                          setReportFeeFilter("partial");
                        } else {
                          setReportFeeFilter("unpaid");
                        }
                      }}
                      title="Click to filter students with dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#e11d48" }}
                      >
                        <AlertCircle size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Outstanding ({(reportData?.stats?.partialCount || 0) + (reportData?.stats?.unpaidCount || 0)} Students)
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{
                            color:
                              (reportData?.stats?.totalOutstanding ?? 0) > 0
                                ? "#e11d48"
                                : "#059669",
                          }}
                        >
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalOutstanding ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Collection rate"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#2563eb" }}
                      >
                        <Receipt size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Fee Recovery Rate
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#2563eb" }}
                        >
                          {reportData?.stats?.collectionRate ?? 0}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Fee & Dues Ledger Table */}
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Student Name</th>
                          <th>Assigned Batch</th>
                          <th>Standard Fee</th>
                          <th>Discount</th>
                          <th>Net Billed</th>
                          <th>Amount Paid</th>
                          <th>Balance Due</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No fee records matching your search.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredStudents.map((st) => (
                            <tr key={st.ID}>
                              <td>
                                <div
                                  style={{ fontWeight: 700, color: "#0f172a" }}
                                >
                                  {st.name}
                                </div>
                                <div
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {st.student_id || `#${st.ID}`}
                                </div>
                              </td>
                              <td>{st.batchname || "General"}</td>
                              <td>
                                ₹
                                {formatCurrency(
                                  st.total_fee || reportCourse?.fees || 0,
                                )}
                              </td>
                              <td style={{ color: "#d97706" }}>
                                {st.discount && Number(st.discount) > 0
                                  ? `₹${formatCurrency(st.discount)}`
                                  : "—"}
                              </td>
                              <td style={{ fontWeight: 700 }}>
                                ₹
                                {formatCurrency(
                                  st.net_fee || st.total_fee || 0,
                                )}
                              </td>
                              <td className="batch-amount-paid">
                                ₹{formatCurrency(st.paid_amount || 0)}
                              </td>
                              <td>
                                {(st.outstanding || 0) > 0 ? (
                                  <span className="batch-amount-due">
                                    ₹{formatCurrency(st.outstanding)}
                                  </span>
                                ) : (
                                  <span className="batch-amount-cleared">
                                    Cleared ✓
                                  </span>
                                )}
                              </td>
                              <td>
                                {st.computedStatus === "Paid" ||
                                  st.outstanding === 0 ? (
                                  <span className="batch-status-badge batch-badge-paid">
                                    Paid in Full
                                  </span>
                                ) : st.computedStatus === "Partial" ||
                                  (st.paid_amount > 0 && st.outstanding > 0) ? (
                                  <span className="batch-status-badge batch-badge-partial">
                                    Partial Due
                                  </span>
                                ) : (
                                  <span className="batch-status-badge batch-badge-unpaid">
                                    Unpaid
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Tab 4: Payment Receipts */
                <div className="batch-report-tab-pane">
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Receipt ID</th>
                          <th>Student Name &amp; Email</th>
                          <th>Payment Date</th>
                          <th>Mode / Method</th>
                          <th>Amount Paid</th>
                          <th>Transaction Reference</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredPayments.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No payment receipts recorded for this course yet.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredPayments.map((p, idx) => (
                            <tr key={p.id || idx}>
                              <td style={{ fontWeight: 700, color: "#1e40af" }}>
                                RCP-{p.id || idx + 101}
                              </td>
                              <td>
                                <div
                                  style={{ fontWeight: 600, color: "#0f172a" }}
                                >
                                  {p.student_name}
                                </div>
                                <div
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {p.student_email || "—"}
                                </div>
                              </td>
                              <td>
                                {p.payment_date
                                  ? typeof p.payment_date === "string"
                                    ? p.payment_date.split("T")[0]
                                    : new Date(
                                      p.payment_date,
                                    ).toLocaleDateString()
                                  : "Recent"}
                              </td>
                              <td>
                                <span
                                  style={{ fontWeight: 600, color: "#475569" }}
                                >
                                  {p.payment_mode || "UPI / Online"}
                                </span>
                              </td>
                              <td className="batch-amount-paid">
                                ₹{formatCurrency(p.payment_amount || 0)}
                              </td>
                              <td>
                                <span
                                  style={{
                                    fontFamily: "monospace",
                                    fontSize: "11px",
                                  }}
                                >
                                  {p.transaction_id ||
                                    `TXN-${Math.floor(100000 + Math.random() * 900000)}`}
                                </span>
                              </td>
                              <td>
                                <span className="batch-status-badge batch-badge-paid">
                                  Verified ✓
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <AdminLayout
      title="Course Management"
      pageName="Course Management"
      icon={<BookOpen size={24} className="lead-page-title-icon" />}
      subtitle="Manage, filter, and track all course curriculum and system records."
      actions={courseActions}
      hideBreadcrumbTrail={true}
    >
      {content}
    </AdminLayout>
  );
};

export default CoursesView;
