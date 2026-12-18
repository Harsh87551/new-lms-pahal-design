import React, { useEffect, useState, useRef } from "react";
import Header from "../components/Header";
import API, { resolveRichMediaUrls, getBackendOrigin } from "../services/api";
import { useAuth } from "../context/AuthContext";

const resolveAttachmentUrl = (url) => {
  if (!url || typeof url !== "string") return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
  const clean = url.startsWith("/") ? url : `/${url}`;
  return `${getBackendOrigin()}${clean}`;
};
import {
  Award,
  Clock,
  HelpCircle,
  CheckCircle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  Search,
  Filter,
  AlertTriangle,
  RotateCcw,
  FileText,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Upload,
  Image as ImageIcon,
  BookOpen,
  Eye,
  Play,
  BarChart2,
  Sparkles,
  Zap,
  Users,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import "./TestSeriesPage.css";

const TestSeriesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  // Page modes: 'DASHBOARD' | 'DETAILS' | 'EXAM' | 'REPORT'
  const { student } = useAuth();
  const getDraftKey = (testId) => `pahal_exam_draft_${student?.id || student?.ID || "anon"}_${testId}`;
  const [viewMode, setViewMode] = useState("DASHBOARD");

  // Hide Student Portal sidebar during test overview/instructions and active exam until submitted/done
  useEffect(() => {
    const active = viewMode === "EXAM" || viewMode === "DETAILS";
    window.dispatchEvent(new CustomEvent("pahal-exam-mode", { detail: { active } }));
    return () => {
      window.dispatchEvent(new CustomEvent("pahal-exam-mode", { detail: { active: false } }));
    };
  }, [viewMode]);

  // Dashboard state
  const [data, setData] = useState({ tests: [], attempts: [], results: [], meta: { courses: [], sections: [], batches: [] }, enrolledBatches: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("ALL"); // ALL | AVAILABLE | UPCOMING | COMPLETED
  const [scoreSort, setScoreSort] = useState(null); // null | "AVG" | "TOP"
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("ALL");
  const [selectedCourse, setSelectedCourse] = useState("ALL");
  const [selectedSection, setSelectedSection] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Selected test for Details Modal/View
  const [activeTest, setActiveTest] = useState(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Live Exam State
  const [examQuestions, setExamQuestions] = useState([]);
  const [examSections, setExamSections] = useState([]);
  const groupedExamSections = React.useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const sec of examSections) {
      const rawName = String(sec.section_name || "").trim();
      const key = rawName.toLowerCase() || `sec_${sec.id}`;
      if (!map.has(key)) {
        const g = { key, section_name: rawName || sec.section_name, sectionIds: [String(sec.id)] };
        map.set(key, g);
        groups.push(g);
      } else {
        map.get(key).sectionIds.push(String(sec.id));
      }
    }
    return groups;
  }, [examSections]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [qId]: 'A' | ['A','B'] | 'text' | { text, image } }
  const [markedForReview, setMarkedForReview] = useState({}); // { [qId]: true }
  const [visitedQuestions, setVisitedQuestions] = useState({ 0: true });
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [examStartTime, setExamStartTime] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingSlots, setUploadingSlots] = useState({});
  const [lastSavedTime, setLastSavedTime] = useState("");
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [activeSubpartTab, setActiveSubpartTab] = useState("all"); // "all" | 0..N-1

  // Report / Results View State
  const [currentReport, setCurrentReport] = useState(null);

  // Timer Ref
  const timerRef = useRef(null);

  // 1. Fetch Tests on Mount & on Dashboard Refresh
  const fetchTests = async () => {
    try {
      setLoading(true);
      const res = await API.get("/tests");
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch test series:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialTestId = searchParams.get("testId");
    const init = async () => {
      if (initialTestId) {
        try {
          await API.post(`/tests/${encodeURIComponent(initialTestId)}/select`);
        } catch (_) { }
      }
      await fetchTests();
      if (initialTestId) {
        handleOpenDetails({ id: Number(initialTestId) });
      }
    };
    init();
  }, []);

  // Keep Browser Back button & Sidebar /tests clicks returning to Test Series Dashboard
  useEffect(() => {
    const viewParam = searchParams.get("view");
    if (!viewParam) {
      setViewMode((prev) => (prev === "DETAILS" || prev === "REPORT" ? "DASHBOARD" : prev));
    }
  }, [searchParams]);

  const handleBackToDashboard = () => {
    setViewMode("DASHBOARD");
    if (searchParams.get("view")) {
      setSearchParams({});
    }
  };

  // Timer Countdown Effect
  useEffect(() => {
    if (viewMode === "EXAM" && remainingSeconds > 0) {
      timerRef.current = setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            handleAutoSubmitOnTimeOut();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [viewMode, remainingSeconds]);

  // Track visited questions as student navigates
  useEffect(() => {
    setActiveSubpartTab("all");
    if (viewMode === "EXAM" && examQuestions.length > 0) {
      const q = examQuestions[currentQIndex];
      if (q) {
        setVisitedQuestions((prev) => ({ ...prev, [q.id]: true }));
      }
    }
  }, [currentQIndex, viewMode, examQuestions]);

  const formatDurationText = (secs) => {
    const s = Math.max(0, Number(secs || 0));
    if (!s) return "0s";
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
    if (mins > 0) return `${mins}m ${rem}s`;
    return `${rem}s`;
  };

  // Format Seconds to MM:SS or HH:MM:SS
  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
    }
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // 2. Open Test Details (fetches live section & question-type breakdown from DB)
  const handleOpenDetails = async (test) => {
    setActiveTest(test);
    setAgreedToTerms(false);
    setViewMode("DETAILS");
    setSearchParams({ view: "details", testId: String(test.id) });
    try {
      const res = await API.get(`/tests/${test.id}`);
      if (res.data.success && res.data.test) {
        setActiveTest(res.data.test);
      }
    } catch (err) {
      console.error("Failed to load test details:", err);
    }
  };

  // 3. Start Live Examination (with localStorage draft recovery)
  const handleStartExam = async (test) => {
    try {
      setLoading(true);
      const res = await API.get(`/tests/${test.id}/questions`);
      if (res.data.success) {
        const questions = res.data.questions || [];
        if (questions.length === 0) {
          alert("This test has no active questions published yet. Please check back later.");
          return;
        }

        const draftKey = getDraftKey(test.id);
        let restoredAnswers = {};
        let restoredSeconds = Number(
          res.data.test?.effective_duration_seconds || Number(test.duration_minutes || 60) * 60
        );

        try {
          const savedRaw = localStorage.getItem(draftKey);
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            if (parsed && parsed.answers) restoredAnswers = parsed.answers;
            if (parsed && Number(parsed.remainingSeconds) > 10 && Number(parsed.remainingSeconds) < restoredSeconds) {
              restoredSeconds = Number(parsed.remainingSeconds);
            }
          }
        } catch (_) { }

        setExamQuestions(questions);
        setExamSections(res.data.sections || []);
        setActiveTest((prev) => ({
          ...(res.data.test || test),
          marking_structure: prev?.marking_structure || res.data.test?.marking_structure || [],
        }));
        setCurrentQIndex(0);
        setAnswers(restoredAnswers);
        setMarkedForReview({});
        setVisitedQuestions({ [questions[0].id]: true });
        setRemainingSeconds(restoredSeconds);
        setExamStartTime(Date.now());
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        setShowSubmitModal(false);
        setViewMode("EXAM");
      } else {
        alert(res.data.message || "Failed to load examination questions.");
      }
    } catch (err) {
      console.error("Error launching exam:", err);
      alert(err.response?.data?.message || "Could not launch examination workspace.");
    } finally {
      setLoading(false);
    }
  };

  // 4. Record Answer with localStorage draft persistence
  const persistDraft = (nextAnswers) => {
    if (activeTest?.id) {
      try {
        localStorage.setItem(
          getDraftKey(activeTest.id),
          JSON.stringify({ answers: nextAnswers, remainingSeconds, savedAt: Date.now() })
        );
      } catch (_) { }
    }
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  };

  const triggerAutoSave = () => {
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  };

  const handleSelectOption = (qId, optionLetter, isMultiple) => {
    setAnswers((prev) => {
      let updated;
      if (isMultiple) {
        const current = Array.isArray(prev[qId])
          ? [...prev[qId]]
          : prev[qId]
            ? [prev[qId]]
            : [];
        if (current.includes(optionLetter)) {
          updated = current.filter((x) => x !== optionLetter);
        } else {
          updated = [...current, optionLetter].sort();
        }
      } else {
        updated = optionLetter;
      }
      const next = { ...prev, [qId]: updated };
      persistDraft(next);
      return next;
    });
  };

  // Record Input Response
  const handleTextAnswerChange = (qId, val) => {
    setAnswers((prev) => {
      const next = { ...prev, [qId]: val };
      persistDraft(next);
      return next;
    });
  };

  // Record Image/Sketch Attachment (uploads directly to backend so submit payload stays tiny)
  const handleImageUpload = async (qId, file) => {
    if (!file) return;
    if (activeTest?.id) {
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("questionId", String(qId));
        const res = await API.post(`/tests/${activeTest.id}/upload-answer`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        if (res.data?.success && res.data.url) {
          setAnswers((prev) => {
            const existing = typeof prev[qId] === "object" ? prev[qId] : { text: prev[qId] || "" };
            triggerAutoSave();
            return {
              ...prev,
              [qId]: {
                ...existing,
                image: res.data.url,
                fileName: file.name,
              },
            };
          });
          return;
        }
      } catch (err) {
        console.error("Direct image upload failed, falling back:", err);
      }
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      setAnswers((prev) => {
        const existing = typeof prev[qId] === "object" ? prev[qId] : { text: prev[qId] || "" };
        triggerAutoSave();
        return {
          ...prev,
          [qId]: {
            ...existing,
            image: e.target.result,
            fileName: file.name,
          },
        };
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = (qId) => {
    setAnswers((prev) => {
      const existing = typeof prev[qId] === "object" ? prev[qId] : { text: prev[qId] || "" };
      triggerAutoSave();
      return {
        ...prev,
        [qId]: {
          ...existing,
          image: null,
          fileName: null,
        },
      };
    });
  };

  // Question-level File Upload (JPG, JPEG, PNG, PDF; multiple images auto-combined into ONE PDF)
  const consolidateQuestionFiles = async (qId, qNum, filesList) => {
    if (!activeTest?.id || !Array.isArray(filesList) || filesList.length === 0) {
      setAnswers((prev) => {
        const existing = typeof prev[qId] === "object" && prev[qId] !== null ? prev[qId] : {};
        const next = {
          ...prev,
          [qId]: { ...existing, files: [], fileUrl: null, fileName: null, fileType: null, pageCount: null },
        };
        triggerAutoSave();
        persistDraft(next);
        return next;
      });
      return;
    }

    const res = await API.post(`/tests/${activeTest.id}/consolidate-answer`, {
      questionId: qId,
      questionNumber: qNum,
      files: filesList,
    });
    if (!res.data?.success || !res.data.url) {
      throw new Error(res.data?.message || "Failed to generate consolidated answer PDF.");
    }

    setAnswers((prev) => {
      const existing = typeof prev[qId] === "object" && prev[qId] !== null ? prev[qId] : {};
      const next = {
        ...prev,
        [qId]: {
          ...existing,
          files: filesList,
          fileUrl: res.data.url,
          fileName: res.data.fileName || `Answer_Q${qNum || qId}.pdf`,
          fileType: res.data.fileType || "application/pdf",
          pageCount: res.data.pageCount || null,
        },
      };
      triggerAutoSave();
      persistDraft(next);
      return next;
    });
  };

  const handleQuestionFilesUpload = async (qId, qNum, fileListInput, replaceExisting = false) => {
    const selectedFiles = Array.from(fileListInput || []);
    if (selectedFiles.length === 0 || !activeTest?.id) return;

    const allowedExts = new Set(["jpg", "jpeg", "png", "pdf"]);
    for (const f of selectedFiles) {
      const ext = String(f.name || "").split(".").pop()?.toLowerCase() || "";
      if (!allowedExts.has(ext)) {
        alert(`Unsupported file "${f.name}". Allowed formats: JPG, JPEG, PNG, PDF.`);
        return;
      }
      if (f.size <= 0 || f.size > 50 * 1024 * 1024) {
        alert(`File "${f.name}" must be between 1 byte and 50 MB.`);
        return;
      }
    }

    setUploadingSlots((prev) => ({ ...prev, [qId]: true }));
    try {
      const existingAns = typeof answers[qId] === "object" && answers[qId] !== null ? answers[qId] : {};
      const baseFiles = replaceExisting ? [] : Array.isArray(existingAns.files) ? [...existingAns.files] : [];

      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("questionId", String(qId));
        const res = await API.post(`/tests/${activeTest.id}/upload-answer`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        if (!res.data?.success || !res.data.url) {
          throw new Error(res.data?.message || `Failed to upload "${file.name}".`);
        }
        baseFiles.push({
          url: res.data.url,
          fileName: file.name,
          fileType: res.data.fileType || file.type || "",
        });
      }

      await consolidateQuestionFiles(qId, qNum, baseFiles);
    } catch (err) {
      console.error("Question file upload error:", err);
      alert(err.response?.data?.message || err.message || "Failed to upload answer file(s). Please try again.");
    } finally {
      setUploadingSlots((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const handleRemoveQuestionFileAt = async (qId, qNum, removeIdx) => {
    const existingAns = typeof answers[qId] === "object" && answers[qId] !== null ? answers[qId] : {};
    const nextFiles = (Array.isArray(existingAns.files) ? existingAns.files : []).filter((_, idx) => idx !== removeIdx);
    setUploadingSlots((prev) => ({ ...prev, [qId]: true }));
    try {
      await consolidateQuestionFiles(qId, qNum, nextFiles);
    } catch (err) {
      console.error("Remove file re-consolidation error:", err);
      alert(err.response?.data?.message || err.message || "Could not update answer PDF.");
    } finally {
      setUploadingSlots((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const handleQuestionNoteChange = (qId, note) => {
    setAnswers((prev) => {
      const existing = typeof prev[qId] === "object" && prev[qId] !== null ? prev[qId] : {};
      const next = {
        ...prev,
        [qId]: {
          ...existing,
          note,
        },
      };
      triggerAutoSave();
      persistDraft(next);
      return next;
    });
  };

  // Clear Response for current question
  const handleClearResponse = () => {
    const q = examQuestions[currentQIndex];
    if (!q) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[q.id];
      triggerAutoSave();
      return next;
    });
  };

  // Toggle Mark for Review
  const handleToggleReview = () => {
    const q = examQuestions[currentQIndex];
    if (!q) return;
    setMarkedForReview((prev) => ({
      ...prev,
      [q.id]: !prev[q.id],
    }));
  };

  // 5. Submit Examination Attempt
  const handleAutoSubmitOnTimeOut = () => {
    alert("Time has elapsed! Your test answers are being submitted automatically for evaluation.");
    executeSubmission();
  };

  const executeSubmission = async () => {
    if (!activeTest) return;
    try {
      setIsSubmitting(true);
      const timeTakenSeconds = examStartTime ? Math.round((Date.now() - examStartTime) / 1000) : 0;

      const payload = {
        answers,
        timeTakenSeconds,
      };

      const res = await API.post(`/tests/${activeTest.id}/submit`, payload);
      if (res.data.success) {
        try {
          localStorage.removeItem(getDraftKey(activeTest.id));
        } catch (_) { }
        setShowSubmitModal(false);
        setCurrentReport(res.data.report);
        setViewMode("REPORT");
        fetchTests();
      } else {
        alert(res.data.message || "Failed to submit examination.");
      }
    } catch (err) {
      console.error("Submission error:", err);
      alert(err.response?.data?.message || "Error submitting test. Please check connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // View past report from dashboard
  const handleViewPastReport = async (attempt) => {
    if (attempt?.status === "Pending Evaluation" || attempt?.is_pending_evaluation) {
      alert("This test is currently being evaluated by the teacher. Your report will be available once evaluation is complete.");
      return;
    }
    try {
      setLoading(true);
      const res = await API.get(`/tests/attempt/${attempt.id}`);
      if (res.data.success) {
        if (res.data.report?.is_pending_evaluation || res.data.report?.status === "Pending Evaluation") {
          alert("This test is currently being evaluated by the teacher. Your report will be available once evaluation is complete.");
          return;
        }
        setCurrentReport(res.data.report);
        setViewMode("REPORT");
        setSearchParams({ view: "report", attemptId: String(attempt.id) });
      } else {
        alert(res.data.message || "Failed to load report.");
      }
    } catch (err) {
      console.error("Error loading attempt report:", err);
      alert("Could not load test attempt report.");
    } finally {
      setLoading(false);
    }
  };

  // 6. Filter Logic
  const testsList = data.tests || [];
  const attemptsList = data.attempts || [];

  const filteredTests = testsList.filter((t) => {
    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (t.title || t.test_name || "").toLowerCase().includes(q);
      const matchCourse = (t.course_name || "").toLowerCase().includes(q);
      const matchBatch = (t.batch_name || "").toLowerCase().includes(q);
      const matchSection = (t.sections || []).some((s) => (s.section_name || "").toLowerCase().includes(q));
      if (!matchTitle && !matchCourse && !matchBatch && !matchSection) return false;
    }

    // Batch Filter
    if (selectedBatch !== "ALL") {
      const matchBatchId = t.batch_id && String(t.batch_id) === String(selectedBatch);
      const matchBatchName = t.batch_name && t.batch_name.toLowerCase().trim() === String(selectedBatch).toLowerCase().trim();
      if (!matchBatchId && !matchBatchName) {
        return false;
      }
    }

    // Course Filter
    if (selectedCourse !== "ALL" && String(t.course_id) !== String(selectedCourse)) {
      return false;
    }

    // Section Filter
    if (
      selectedSection !== "ALL" &&
      !(t.sections || []).some((s) => String(s.section_name || "").trim() === selectedSection)
    ) {
      return false;
    }

    // Tab Filter
    const attempt = attemptsList.find((att) => String(att.test_id) === String(t.id));
    const availStatus = t.availability_status || "AVAILABLE";

    if (activeTab === "AVAILABLE") {
      return availStatus === "AVAILABLE";
    }
    if (activeTab === "UPCOMING") {
      return availStatus === "UPCOMING";
    }
    if (activeTab === "COMPLETED") {
      return !!attempt;
    }

    return true;
  });

  if (scoreSort === "TOP" || scoreSort === "AVG") {
    filteredTests.sort((a, b) => {
      const attA = attemptsList.find((att) => String(att.test_id) === String(a.id));
      const attB = attemptsList.find((att) => String(att.test_id) === String(b.id));
      const valA = scoreSort === "TOP" ? Number(attA?.score || 0) : Number(attA?.percentage || 0);
      const valB = scoreSort === "TOP" ? Number(attB?.score || 0) : Number(attB?.percentage || 0);
      return valB - valA;
    });
  }

  // KPI Calculations
  const totalAvailable = testsList.length;
  const attemptedCount = attemptsList.length;
  const avgScore =
    attemptedCount > 0
      ? (attemptsList.reduce((acc, curr) => acc + Number(curr.percentage || 0), 0) / attemptedCount).toFixed(1)
      : 0;
  const highestScore =
    attemptedCount > 0
      ? Math.max(...attemptsList.map((att) => Number(att.score || 0)))
      : 0;

  // Pagination for structured test table
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, selectedBatch, selectedCourse, selectedSection, scoreSort]);

  const totalPages = Math.max(1, Math.ceil(filteredTests.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIdx = (safeCurrentPage - 1) * pageSize;
  const paginatedTests = filteredTests.slice(startIdx, startIdx + pageSize);

  // Question counts for current exam
  const currentQ = examQuestions[currentQIndex] || null;
  const totalExamQuestions = examQuestions.length;

  const answeredCount = Object.keys(answers).filter((k) => {
    const val = answers[k];
    if (val === undefined || val === null) return false;
    if (typeof val === "number") return !Number.isNaN(val);
    if (typeof val === "string") return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === "object") {
      return Boolean(
        val.fileUrl ||
        val.note?.trim() ||
        val.text?.trim() ||
        val.image ||
        (Array.isArray(val.files) && val.files.length > 0)
      );
    }
    return false;
  }).length;

  const reviewCount = Object.values(markedForReview).filter(Boolean).length;
  const unansweredCount = Math.max(0, totalExamQuestions - answeredCount);

  // Helper for Question Palette status
  const getQuestionStatus = (q) => {
    const val = answers[q.id];
    const isAns =
      val !== undefined &&
      val !== null &&
      (typeof val === "number"
        ? !Number.isNaN(val)
        : typeof val === "string"
          ? val.trim() !== ""
          : Array.isArray(val)
            ? val.length > 0
            : Boolean(
              val?.fileUrl ||
              val?.note?.trim() ||
              val?.text?.trim() ||
              val?.image ||
              (Array.isArray(val?.files) && val.files.length > 0)
            ));
    const isRev = !!markedForReview[q.id];
    const isVis = !!visitedQuestions[q.id];

    if (isRev) return "review";
    if (isAns) return "answered";
    if (isVis) return "unanswered";
    return "not-visited";
  };

  // Helper: friendly name for question types
  const getQuestionTypeLabel = (type) => {
    switch (String(type || "").toUpperCase()) {
      case "MCQ":
      case "SINGLE":
        return "Single Choice (MCQ)";
      case "MSQ":
      case "MULTIPLE":
        return "Multiple-Select (MSQ)";
      case "INTEGER":
      case "NUMERICAL":
        return "Numerical / Integer Type";
      case "ONE_WORD":
        return "One-Word Answer";
      case "TRUE_FALSE":
        return "True / False";
      case "SHORT_ANSWER":
        return "Short Answer (Text)";
      case "LONG_DESCRIPTIVE":
        return "Long Descriptive (Essay)";
      case "CREATIVE":
      case "CREATIVE_SKETCH":
      case "SKETCHING":
        return "Creative / Drawing";
      default:
        return "Objective MCQ";
    }
  };

  // -------------------------------------------------------------
  // RENDER: EXAM WORKSPACE (Distraction-Free)
  // -------------------------------------------------------------
  if (viewMode === "EXAM") {
    const isTimeLow = remainingSeconds <= 300;
    const isTimeCritical = remainingSeconds <= 120;
    const isCreativeTest = Number(activeTest?.test_type) === 1;
    const isCreativeSection = String(currentQ?.section_type || "").toLowerCase() === "creative";
    const qTypeUpper = String(currentQ?.type || currentQ?.question_type || "MCQ").trim().toUpperCase();
    const isMultiple = qTypeUpper === "MULTIPLE" || qTypeUpper === "MSQ";
    const isInteger = qTypeUpper === "INTEGER" || qTypeUpper === "NUMERICAL";
    const isOneWord = qTypeUpper === "ONE_WORD";
    const isTrueFalse = qTypeUpper === "TRUE_FALSE";
    const isShortAnswer = qTypeUpper === "SHORT_ANSWER";
    const isLongDescriptive = qTypeUpper === "LONG_DESCRIPTIVE";
    const isSketching =
      qTypeUpper === "CREATIVE" ||
      qTypeUpper === "CREATIVE_SKETCH" ||
      qTypeUpper === "SKETCHING" ||
      isCreativeTest ||
      isCreativeSection;

    const currentAnswer = answers[currentQ?.id];
    const hasComprehension = Boolean(currentQ?.comprehension_passage);

    const renderQuestionContent = () => (
      <div className="exam-question-content-inner" key={currentQ?.id}>
        {/* Question Meta Header */}
        <div className="exam-question-header-row">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span className="exam-q-num-badge">
              Question {currentQIndex + 1} of {totalExamQuestions}
            </span>
            {currentQ?.section_name && (
              <span className="test-exam-tag">{currentQ.section_name}</span>
            )}
          </div>

          <div className="exam-marks-pills">
            <span className="exam-pill-pos">+{currentQ?.marks ?? 1} Marks</span>
            {Number(currentQ?.negative_marks) > 0 ? (
              <span className="exam-pill-neg">-{currentQ.negative_marks} Negative</span>
            ) : (
              <span className="exam-pill-pos" style={{ background: "#f0fdf4", color: "#166534" }}>
                No Negative
              </span>
            )}
          </div>
        </div>

        {/* Mathematical Equation Block (if question has math) */}
        {currentQ?.has_math && currentQ?.math_formula && (
          <div className="math-formula-box">
            <div style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "4px" }}>
              Mathematical Formula / Expression:
            </div>
            <code>{currentQ.math_formula}</code>
          </div>
        )}

        {/* Question Diagram / SVG Figure (if question has diagram) */}
        {currentQ?.svg_markup && (
          <div className="exam-diagram-box">
            {currentQ.diagram_title && (
              <div className="exam-diagram-title">
                <ImageIcon size={14} />
                <span>{currentQ.diagram_title}</span>
              </div>
            )}
            <div
              dangerouslySetInnerHTML={{ __html: currentQ.svg_markup }}
              style={{ maxWidth: "420px", margin: "0 auto" }}
            />
          </div>
        )}

        {/* Question Text Statement (supports HTML & inline images) */}
        <div
          className="exam-question-text exam-html-content"
          dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(currentQ?.text || "") }}
        />

        {/* Question Input Controls by Type */}

        {/* 1. Standard MCQ or Multiple-Select (MSQ) — supports A through E */}
        {currentQ?.options && !isTrueFalse && !isInteger && !isOneWord && (
          <div className="exam-options-list">
            {Object.keys(currentQ.options).map((key) => {
              const optText = currentQ.options[key];
              if (!optText) return null;
              const isSelected = isMultiple
                ? Array.isArray(currentAnswer)
                  ? currentAnswer.includes(key)
                  : currentAnswer === key
                : Array.isArray(currentAnswer)
                  ? currentAnswer[0] === key
                  : currentAnswer === key;

              return (
                <div
                  key={key}
                  className={`exam-option-card ${isSelected ? "selected" : ""} ${isMultiple ? "is-msq" : "is-mcq"}`}
                  onClick={() => handleSelectOption(currentQ.id, key, isMultiple)}
                >
                  {/* Selector Indicator: Circle for MCQ, Square Checkbox for MSQ */}
                  <div
                    className={`exam-option-selector ${isMultiple ? "selector-checkbox" : "selector-circle"} ${isSelected ? "checked" : ""}`}
                    aria-label={isMultiple ? `Checkbox ${key}` : `Radio ${key}`}
                  >
                    {isMultiple ? (
                      isSelected && <Check size={13} strokeWidth={3.2} className="selector-check-icon" />
                    ) : (
                      isSelected && <span className="selector-radio-dot" />
                    )}
                  </div>

                  <div
                    className="exam-option-text exam-html-content"
                    dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(optText) }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* 1B. INTEGER / Numerical Input */}
        {isInteger && (
          <div className="exam-numeric-input-wrap">
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "10px" }}>
              Enter your Numerical / Integer Answer:
            </div>
            <input
              type="number"
              step="any"
              className="exam-numeric-input"
              placeholder="e.g., 25 or 25.5"
              value={currentAnswer !== undefined && currentAnswer !== null ? currentAnswer : ""}
              onChange={(e) => handleTextAnswerChange(currentQ.id, e.target.value)}
            />
            <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "8px" }}>
              Enter numbers only (decimals allowed if applicable).
            </div>
          </div>
        )}

        {/* 1C. ONE_WORD Input */}
        {isOneWord && (
          <div className="exam-numeric-input-wrap">
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "10px" }}>
              Enter your One-Word / Exact Short Answer:
            </div>
            <input
              type="text"
              className="exam-numeric-input"
              placeholder="Type your exact answer..."
              value={typeof currentAnswer === "string" ? currentAnswer : ""}
              onChange={(e) => handleTextAnswerChange(currentQ.id, e.target.value)}
            />
            <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "8px" }}>
              Answers are evaluated case-insensitively with whitespace trimmed.
            </div>
          </div>
        )}

        {/* 2. TRUE / FALSE Input */}
        {isTrueFalse && (
          <div className="exam-options-list">
            {["TRUE", "FALSE"].map((opt) => {
              const isSelected = String(currentAnswer || "").toUpperCase() === opt;
              return (
                <div
                  key={opt}
                  className={`exam-option-card ${isSelected ? "selected" : ""} is-mcq`}
                  onClick={() => handleSelectOption(currentQ.id, opt, false)}
                >
                  <div
                    className={`exam-option-selector selector-circle ${isSelected ? "checked" : ""}`}
                    aria-label={`Radio ${opt}`}
                  >
                    {isSelected && <span className="selector-radio-dot" />}
                  </div>
                  <div className="exam-option-text" style={{ fontWeight: 800 }}>
                    {opt}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 3. Short Answer & Long Descriptive Text Editor */}
        {(isShortAnswer || isLongDescriptive) && (
          <div className="exam-text-editor-wrap">
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "8px" }}>
              {isShortAnswer
                ? "Write your concise solution below (1-3 paragraphs):"
                : "Write your in-depth analytical response below:"}
            </div>
            <textarea
              className="exam-textarea"
              style={{ minHeight: isLongDescriptive ? "220px" : "130px" }}
              placeholder="Type your response here. Your work will be evaluated against official grading criteria..."
              value={typeof currentAnswer === "string" ? currentAnswer : currentAnswer?.text || ""}
              onChange={(e) => handleTextAnswerChange(currentQ.id, e.target.value)}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "11.5px",
                color: "var(--text-muted)",
                marginTop: "6px",
              }}
            >
              <span>Rich Text Input & Character Counter</span>
              <span>
                Length: {(typeof currentAnswer === "string" ? currentAnswer : currentAnswer?.text || "").length}{" "}
                characters
              </span>
            </div>
          </div>
        )}

        {/* 4. Single Question-Level Answer Upload (PDF or Multiple Images -> One Consolidated PDF) */}
        {(() => {
          if (!isSketching) return null;

          const ansObj = typeof currentAnswer === "object" && currentAnswer !== null ? currentAnswer : {};
          const uploadedFiles = Array.isArray(ansObj.files) ? ansObj.files : [];
          const consolidatedUrl = ansObj.fileUrl ? resolveAttachmentUrl(ansObj.fileUrl) : "";
          const isUploadingNow = Boolean(uploadingSlots[currentQ.id]);

          return (
            <div className="exam-text-editor-wrap">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "#fff5f0",
                  border: "1px solid #ffc4a8",
                  marginBottom: "14px",
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 800, color: "#3B3936" }}>
                  Answer Submission (PDF or Multiple Images → 1 Consolidated PDF)
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: consolidatedUrl ? "#dcfce7" : "#ffffff",
                    color: consolidatedUrl ? "#15803d" : "#0369a1",
                    border: "1px solid #bae6fd",
                  }}
                >
                  {isUploadingNow
                    ? "Generating PDF..."
                    : consolidatedUrl
                      ? `PDF Ready${ansObj.pageCount ? ` (${ansObj.pageCount} ${ansObj.pageCount === 1 ? "page" : "pages"})` : ""}`
                      : "No file uploaded yet"}
                </div>
              </div>

              {/* Consolidated Answer PDF Preview Card */}
              {consolidatedUrl && (
                <div
                  style={{
                    border: "1.5px solid #22c55e",
                    borderRadius: "10px",
                    padding: "12px 14px",
                    background: "#f0fdf4",
                    marginBottom: "14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <FileText size={18} color="#15803d" />
                      <div>
                        <div style={{ fontSize: "13px", fontWeight: 800, color: "#14532d" }}>
                          {ansObj.fileName || `Answer_Q${currentQIndex + 1}.pdf`}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#166534" }}>
                          Final answer PDF ready for submission{ansObj.pageCount ? ` · ${ansObj.pageCount} page(s)` : ""}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <a
                        href={consolidatedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          background: "#16a34a",
                          color: "#ffffff",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        <FileText size={13} />
                        Preview PDF
                      </a>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          background: "#ffffff",
                          color: "#b33a0b",
                          border: "1px solid #93c5fd",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: isUploadingNow ? "not-allowed" : "pointer",
                        }}
                      >
                        <Upload size={13} />
                        Replace File(s)
                        <input
                          type="file"
                          multiple
                          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                          disabled={isUploadingNow}
                          style={{ display: "none" }}
                          onChange={(e) => {
                            if (e.target.files?.length) {
                              handleQuestionFilesUpload(currentQ.id, currentQIndex + 1, e.target.files, true);
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Individual uploaded files list (preserving upload order with remove buttons) */}
                  {uploadedFiles.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px", paddingTop: "10px", borderTop: "1px dashed #bbf7d0" }}>
                      {uploadedFiles.map((fItem, fIdx) => (
                        <div
                          key={`${fItem.url}_${fIdx}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            background: "#ffffff",
                            border: "1px solid #bbf7d0",
                            borderRadius: "6px",
                            padding: "4px 8px",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            color: "#166534",
                          }}
                        >
                          <span>
                            {fIdx + 1}. {fItem.fileName}
                          </span>
                          <button
                            type="button"
                            disabled={isUploadingNow}
                            onClick={() => handleRemoveQuestionFileAt(currentQ.id, currentQIndex + 1, fIdx)}
                            title="Remove this file"
                            style={{
                              background: "none",
                              border: "none",
                              color: "#dc2626",
                              cursor: isUploadingNow ? "not-allowed" : "pointer",
                              padding: "0 2px",
                              display: "inline-flex",
                              alignItems: "center",
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Upload / Add More Images or PDF Box */}
              <label
                className="exam-sketch-upload-box"
                style={{
                  display: "block",
                  padding: "18px 14px",
                  marginBottom: "12px",
                  opacity: isUploadingNow ? 0.65 : 1,
                  pointerEvents: isUploadingNow ? "none" : "auto",
                }}
              >
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  disabled={isUploadingNow}
                  style={{ display: "none" }}
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleQuestionFilesUpload(currentQ.id, currentQIndex + 1, e.target.files, false);
                    }
                    e.target.value = "";
                  }}
                />
                <Upload size={22} style={{ color: "#ED571A", marginBottom: "6px" }} />
                <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)" }}>
                  {isUploadingNow
                    ? "Uploading & Combining into PDF..."
                    : consolidatedUrl
                      ? "Add More Images or PDF Pages"
                      : "Upload Answer PDF or Select Multiple Images"}
                </div>
                <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                  Supports JPG, JPEG, PNG, PDF · Multiple images are automatically combined into one PDF in upload order
                </div>
              </label>

              {/* Question-level Student Note */}
              <textarea
                className="exam-textarea"
                style={{ minHeight: "74px", fontSize: "13px" }}
                placeholder="Optional: Add notes or design rationale for this question..."
                value={ansObj?.note || ""}
                onChange={(e) => handleQuestionNoteChange(currentQ.id, e.target.value)}
              />
            </div>
          );
        })()}
      </div>
    );

    return (
      <div className="exam-fullscreen-workspace">
        {/* Exam Sticky Top Header */}
        <header className="exam-header">
          <div className="exam-header-title-wrap">
            <span className="test-exam-tag">{activeTest?.course_name || "Examination"}</span>
            <div className="exam-header-title" title={activeTest?.test_name || activeTest?.title}>
              {activeTest?.test_name || activeTest?.title}
            </div>
          </div>

          {/* Auto-Save & Timer */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {lastSavedTime && (
              <div className="auto-save-pill">
                <span className="auto-save-dot" />
                <span>Auto-Saved {lastSavedTime}</span>
              </div>
            )}

            <div
              className={`exam-timer-pill ${isTimeCritical ? "exam-timer-danger" : isTimeLow ? "exam-timer-warning" : ""
                }`}
            >
              <Clock size={17} />
              <span>{formatTime(remainingSeconds)}</span>
            </div>
          </div>

          {/* Header Action: Finish & Submit */}
          <div className="exam-header-actions">
            <button
              type="button"
              className="exam-btn-palette-toggle"
              onClick={() => setMobilePaletteOpen((prev) => !prev)}
              title="Open Question Palette"
            >
              <Award size={15} />
              <span>Palette ({answeredCount}/{totalExamQuestions})</span>
            </button>
            <button className="exam-btn-submit" onClick={() => setShowSubmitModal(true)}>
              <Check size={16} />
              <span>Submit Examination</span>
            </button>
          </div>
        </header>

        {/* Exam Body Grid: Left Question Area + Right Palette */}
        <div className="exam-body-grid">
          <main className="exam-question-area">
            <div className="exam-question-scroll-wrapper">
              {/* Section Switcher Bar (when test has sections) */}
              {groupedExamSections.length > 0 && (
                <div className="exam-sections-bar">
                  {groupedExamSections.map((sec) => {
                    const isSecActive = sec.sectionIds.includes(String(currentQ?.section_id));
                    const firstIdx = examQuestions.findIndex((q) => sec.sectionIds.includes(String(q.section_id)));
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        className={`exam-section-pill ${isSecActive ? "active" : ""}`}
                        onClick={() => {
                          if (firstIdx >= 0) setCurrentQIndex(firstIdx);
                        }}
                      >
                        {sec.section_name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main Question Body: Split Screen (if Comprehension) or Standard (if Normal) */}
              {hasComprehension ? (
                <div className="exam-split-workspace">
                  {/* Left Column: Comprehension Passage (Fixed/Anchored) */}
                  <div className="exam-split-passage-col">
                    <div className="exam-split-passage-card">
                      <div className="exam-comprehension-title">
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <BookOpen size={16} />
                          <span>{currentQ.comprehension_title || "Reading Passage / Comprehension"}</span>
                        </div>
                        <span className="exam-passage-badge">Reference Passage</span>
                      </div>
                      <div
                        className="exam-comprehension-body exam-html-content"
                        dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(currentQ.comprehension_passage) }}
                      />
                    </div>
                  </div>

                  {/* Right Column: Question Content */}
                  <div className="exam-split-question-col">
                    {renderQuestionContent()}
                  </div>
                </div>
              ) : (
                <div className="exam-standard-workspace">
                  {renderQuestionContent()}
                </div>
              )}
            </div>

            {/* Exam Bottom Navigation Bar */}
            <div className="exam-bottom-bar">
              <div className="exam-bottom-left">
                <button
                  className="exam-btn-review"
                  onClick={handleToggleReview}
                  style={{
                    background: markedForReview[currentQ?.id] ? "#ED571A" : "",
                    color: markedForReview[currentQ?.id] ? "#ffffff" : "",
                  }}
                >
                  {markedForReview[currentQ?.id] ? "Marked for Review" : "Mark for Review"}
                </button>
                <button
                  className="test-btn-details"
                  onClick={handleClearResponse}
                  title="Clear selected answer"
                >
                  Clear Response
                </button>
              </div>

              <div className="exam-bottom-right">
                <button
                  className="test-btn-details"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                  style={{ opacity: currentQIndex === 0 ? 0.5 : 1, cursor: currentQIndex === 0 ? "not-allowed" : "pointer" }}
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>

                {currentQIndex < totalExamQuestions - 1 ? (
                  <button
                    className="exam-btn-save-next"
                    onClick={() => setCurrentQIndex((prev) => Math.min(totalExamQuestions - 1, prev + 1))}
                  >
                    <span>Save & Next</span>
                    <ChevronRight size={16} />
                  </button>
                ) : (
                  <button className="exam-btn-save-next" style={{ background: "#10b981" }} onClick={() => setShowSubmitModal(true)}>
                    <span>Finish & Submit</span>
                    <CheckCircle size={16} />
                  </button>
                )}
              </div>
            </div>
          </main>

          {/* Right Question Palette Pane */}
          {mobilePaletteOpen && (
            <div className="exam-palette-backdrop" onClick={() => setMobilePaletteOpen(false)} />
          )}

          <aside className={`exam-palette-pane ${mobilePaletteOpen ? "mobile-open" : ""}`}>
            <div className="mobile-palette-close-row">
              <span className="exam-palette-title" style={{ margin: 0 }}>Question Palette</span>
              <button
                type="button"
                className="mobile-palette-close-btn"
                onClick={() => setMobilePaletteOpen(false)}
                title="Close Palette"
              >
                <X size={18} />
              </button>
            </div>

            <div className="exam-palette-title" style={{ display: mobilePaletteOpen ? "none" : "block" }}>
              Question Palette & Status
            </div>

            {/* Legend */}
            <div className="exam-palette-legend">
              <div className="legend-item">
                <span className="legend-badge badge-answered" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="legend-item">
                <span className="legend-badge badge-unanswered" />
                <span>Unanswered ({unansweredCount})</span>
              </div>
              <div className="legend-item">
                <span className="legend-badge badge-review" />
                <span>Review ({reviewCount})</span>
              </div>
              <div className="legend-item">
                <span className="legend-badge badge-not-visited" />
                <span>Not Visited</span>
              </div>
            </div>

            {/* Question Buttons Grid (Grouped by Section Name when sections exist) */}
            {groupedExamSections.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", overflowY: "auto", paddingRight: "2px" }}>
                {groupedExamSections.map((sec) => {
                  const secQuestions = examQuestions
                    .map((q, idx) => ({ q, idx }))
                    .filter((item) => sec.sectionIds.includes(String(item.q.section_id)));
                  if (secQuestions.length === 0) return null;
                  const secAnswered = secQuestions.filter((item) => getQuestionStatus(item.q) === "answered").length;

                  return (
                    <div key={sec.key}>
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 800,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                          marginBottom: "8px",
                          display: "flex",
                          justifyContent: "space-between",
                        }}
                      >
                        <span>{sec.section_name}</span>
                        <span>{secAnswered}/{secQuestions.length}</span>
                      </div>
                      <div className="exam-palette-grid">
                        {secQuestions.map(({ q, idx }) => {
                          const status = getQuestionStatus(q);
                          const isCurrent = idx === currentQIndex;
                          return (
                            <button
                              key={q.id}
                              className={`palette-q-btn ${status} ${isCurrent ? "current" : ""}`}
                              onClick={() => {
                                setCurrentQIndex(idx);
                                setMobilePaletteOpen(false);
                              }}
                              title={`${sec.section_name} • Question ${idx + 1}`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="exam-palette-grid">
                {examQuestions.map((q, idx) => {
                  const status = getQuestionStatus(q);
                  const isCurrent = idx === currentQIndex;

                  return (
                    <button
                      key={q.id}
                      className={`palette-q-btn ${status} ${isCurrent ? "current" : ""}`}
                      onClick={() => {
                        setCurrentQIndex(idx);
                        setMobilePaletteOpen(false);
                      }}
                      title={`Jump to Question ${idx + 1}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Palette Summary Progress */}
            <div
              style={{
                marginTop: "auto",
                paddingTop: "20px",
                borderTop: "1px solid var(--border)",
                fontSize: "12px",
                color: "var(--text-muted)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span>Completion Rate:</span>
                <b>
                  {Math.round((answeredCount / (totalExamQuestions || 1)) * 100)}%
                </b>
              </div>
              <div
                style={{
                  width: "100%",
                  height: "6px",
                  background: "var(--border)",
                  borderRadius: "3px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.round((answeredCount / (totalExamQuestions || 1)) * 100)}%`,
                    height: "100%",
                    background: "#10b981",
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            </div>
          </aside>
        </div>

        {/* Submission Confirmation Modal */}
        {showSubmitModal && (
          <div className="submit-modal-backdrop">
            <div className="submit-modal-box">
              <div className="submit-modal-title">Final Examination Submission</div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
                Please review your progress summary before final evaluation:
              </p>

              <div className="submit-modal-stats">
                <div className="submit-stat-item">
                  <span>Total Questions:</span>
                  <strong>{totalExamQuestions}</strong>
                </div>
                <div className="submit-stat-item">
                  <span>Answered:</span>
                  <strong style={{ color: "#10b981" }}>{answeredCount}</strong>
                </div>
                <div className="submit-stat-item">
                  <span>Unanswered:</span>
                  <strong style={{ color: unansweredCount > 0 ? "#dc2626" : "var(--text-main)" }}>
                    {unansweredCount}
                  </strong>
                </div>
                <div className="submit-stat-item">
                  <span>Marked for Review:</span>
                  <strong style={{ color: "#ED571A" }}>{reviewCount}</strong>
                </div>
              </div>

              {unansweredCount > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#fef3c7",
                    color: "#b45309",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    fontSize: "12px",
                    marginBottom: "18px",
                  }}
                >
                  <AlertTriangle size={16} />
                  <span>
                    You have <b>{unansweredCount}</b> unattempted questions. Once submitted, answers cannot be edited.
                  </span>
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  className="test-btn-details"
                  disabled={isSubmitting}
                  onClick={() => setShowSubmitModal(false)}
                >
                  Return to Paper
                </button>
                <button
                  className="exam-btn-submit"
                  disabled={isSubmitting}
                  onClick={executeSubmission}
                >
                  {isSubmitting ? "Evaluating Solutions..." : "Confirm & Submit Test"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // RENDER: TEST OVERVIEW & INSTRUCTIONS VIEW
  // -------------------------------------------------------------
  if (viewMode === "DETAILS" && activeTest) {
    const pastAttempt = attemptsList.find((att) => String(att.test_id) === String(activeTest.id));
    const canReattempt = Boolean(activeTest.allow_reattempt);
    const isAttemptedLocked = Boolean(pastAttempt) && !canReattempt;
    const availStatus = activeTest.availability_status || "AVAILABLE";
    const canStart = availStatus === "AVAILABLE" && !isAttemptedLocked;

    return (
      <>
        <Header
          title="Examination Overview & Official Guidelines"
          subtitle="Review the section-wise pattern, marking scheme, and schedule before starting"
        />

        <div className="page-body">
          <div className="test-details-container">
            {/* Header */}
            <div className="test-details-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px", flexWrap: "wrap" }}>
                <span className="test-exam-tag">{activeTest.course_name || "Course Test"}</span>
                {activeTest.batch_name && (
                  <span className="test-batch-badge" style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "11.5px",
                    fontWeight: 700,
                    background: "rgba(237, 87, 26, 0.12)",
                    color: "#ED571A",
                    padding: "3px 10px",
                    borderRadius: "12px",
                    border: "1px solid rgba(237, 87, 26, 0.3)",
                  }}>
                    <Users size={12} /> Batch: {activeTest.batch_name}
                  </span>
                )}
                {activeTest.test_type_label && (
                  <span className="test-difficulty-pill diff-moderate">{activeTest.test_type_label}</span>
                )}
                {activeTest.is_enrolled && (
                  <span className="test-difficulty-pill diff-easy">Enrolled Batch</span>
                )}
                {availStatus === "UPCOMING" && (
                  <span className="test-difficulty-pill diff-moderate">Upcoming</span>
                )}
                {availStatus === "EXPIRED" && (
                  <span className="test-difficulty-pill diff-hard">Window Closed</span>
                )}
              </div>
              <h1 className="test-details-title">{activeTest.test_name || activeTest.title}</h1>
              <div className="test-details-sub">
                <span>Sections: <b>{new Set((activeTest.sections || []).map((s) => String(s.section_name || "").trim().toLowerCase()).filter(Boolean)).size || 1}</b></span>
                {(activeTest.start_date || activeTest.end_date) && (
                  <>
                    <span>•</span>
                    <span>
                      Schedule:{" "}
                      <b>
                        {activeTest.start_date || "Open"} {activeTest.start_time || ""}
                        {activeTest.end_date ? ` → ${activeTest.end_date} ${activeTest.end_time || ""}` : ""}
                      </b>
                    </span>
                  </>
                )}
                {activeTest.force_time && !["0", "no", "false"].includes(String(activeTest.force_time).toLowerCase()) && (
                  <>
                    <span>•</span>
                    <span style={{ color: "#dc2626", fontWeight: 700 }}>Strict Timed Window</span>
                  </>
                )}
              </div>
            </div>

            {/* Test Specification Grid */}
            <div className="test-spec-grid">
              <div className="test-spec-box">
                <span className="test-spec-label">Total Questions</span>
                <span className="test-spec-val">{activeTest.total_questions || 0}</span>
              </div>
              <div className="test-spec-box">
                <span className="test-spec-label">Total Marks</span>
                <span className="test-spec-val">{activeTest.total_marks || 0}</span>
              </div>
              <div className="test-spec-box">
                <span className="test-spec-label">Duration</span>
                <span className="test-spec-val">{activeTest.duration_minutes || 60} Mins</span>
              </div>
              <div className="test-spec-box">
                <span className="test-spec-label">Max Negative Marking</span>
                <span className="test-spec-val" style={{ color: activeTest.negative_marking > 0 ? "#dc2626" : "#059669" }}>
                  {activeTest.negative_marking > 0 ? `-${activeTest.negative_marking} Marks` : "No Negative"}
                </span>
              </div>
            </div>

            {/* Dynamic Question-Type Breakdown */}
            {activeTest.question_type_breakdown?.length > 0 && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
                {activeTest.question_type_breakdown.map((qt) => (
                  <span key={qt.question_type} className="test-difficulty-pill diff-moderate">
                    {qt.count} × {getQuestionTypeLabel(qt.question_type)}
                  </span>
                ))}
              </div>
            )}

            {/* 1. Admin / Faculty Extra Paper Instructions (Shown First) */}
            {(activeTest.instructions || activeTest.description) && (
              <div
                className="test-instructions-box"
                style={{ marginBottom: "18px", background: "#f0f9ff", borderColor: "#bae6fd" }}
              >
                <div className="test-instructions-title" style={{ color: "#0369a1" }}>
                  <BookOpen size={18} color="#ED571A" />
                  <span>Paper Instructions</span>
                </div>
                <div
                  style={{
                    fontSize: "13.5px",
                    color: "#2B2A28",
                    lineHeight: 1.65,
                    whiteSpace: "pre-line",
                  }}
                >
                  {activeTest.instructions || activeTest.description}
                </div>
              </div>
            )}


            {/* Section-wise Marking Scheme (if test has sections) */}
            {activeTest.sections?.length > 0 && (
              <div style={{ marginBottom: "22px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: 800, color: "var(--text-main)", marginBottom: "10px" }}>
                  Section-wise Pattern &amp; Marking Scheme
                </h3>
                <table className="section-scheme-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Section Name</th>
                      <th>Questions</th>
                      <th>Marks / Q</th>
                      <th>Negative / Q</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const grouped = [];
                      const map = new Map();
                      for (const sec of activeTest.sections) {
                        const rawName = String(sec.section_name || "").trim() || "General";
                        const key = rawName.toLowerCase();
                        if (!map.has(key)) {
                          const entry = {
                            key,
                            section_name: rawName,
                            total_q: Number(sec.total_q || 0),
                            marksSet: new Set([String(sec.marks_per_q)]),
                            negSet: new Set(Number(sec.negative_marks_per_q) > 0 ? [String(sec.negative_marks_per_q)] : []),
                          };
                          map.set(key, entry);
                          grouped.push(entry);
                        } else {
                          const entry = map.get(key);
                          entry.total_q += Number(sec.total_q || 0);
                          entry.marksSet.add(String(sec.marks_per_q));
                          if (Number(sec.negative_marks_per_q) > 0) {
                            entry.negSet.add(String(sec.negative_marks_per_q));
                          }
                        }
                      }
                      return grouped.map((sec, sIdx) => {
                        const marksLabel = Array.from(sec.marksSet).map((m) => `+${m}`).join(" / ");
                        const negLabel = sec.negSet.size > 0 ? Array.from(sec.negSet).map((n) => `-${n}`).join(" / ") : "0";
                        return (
                          <tr key={sec.key}>
                            <td>{sIdx + 1}</td>
                            <td><b>{sec.section_name}</b></td>
                            <td>{sec.total_q}</td>
                            <td style={{ color: "#059669", fontWeight: 700 }}>{marksLabel}</td>
                            <td style={{ color: sec.negSet.size > 0 ? "#dc2626" : "var(--text-muted)", fontWeight: 700 }}>
                              {negLabel}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. Common Examination Instructions */}
            <div className="test-instructions-box">
              <div className="test-instructions-title">
                <BookOpen size={18} color="#ED571A" />
                <span>Common Examination Instructions &amp; Navigation Rules</span>
              </div>
              <ol className="test-instructions-list">
                <li>
                  <b>Timed Examination ({activeTest.duration_minutes || 60} Minutes):</b> The countdown timer at the top indicates remaining time. When it reaches zero, your saved answers are automatically submitted.
                </li>
                <li>
                  <b>Section &amp; Question Palette:</b> Switch between sections using the top bar or jump directly to any question from the right-hand palette (Green = Answered, Red = Unanswered, Purple = Marked for Review).
                </li>
                {activeTest.marking_structure?.some(
                  (q) =>
                    Number(q.subparts_count || 1) > 1 ||
                    String(q.question_type || "").toUpperCase() === "CREATIVE"
                ) && (
                    <li>
                      <b>Sub-parts, PDF/Image Uploads &amp; Notes:</b> For Creative / sub-part questions, upload one clear PDF or image file for each sub-part slot shown and write a brief note or caption explaining your work.
                    </li>
                  )}
                <li>
                  <b>Question Formats:</b> Depending on the paper, questions may include Single Choice (`MCQ`), Multiple-Select (`MSQ`), Numerical (`INTEGER`), `ONE_WORD`, and `CREATIVE` drawing/upload questions.
                </li>
                <li>
                  <b>Marking &amp; Negative Deductions:</b> Each question follows its own marks/negative marks or the section default shown in the table above. Unattempted questions carry zero penalty.
                </li>
                <li>
                  <b>Draft Auto-Save:</b> Your selections and uploads are automatically backed up as you attempt the test so an accidental refresh preserves your progress.
                </li>
              </ol>
            </div>

            {/* Instruction Agreement Checkbox (Hidden when already attempted & re-attempt is disabled) */}
            {!isAttemptedLocked && (
              <label className="test-confirm-agreement">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  style={{ width: "18px", height: "18px", cursor: "pointer" }}
                />
                <span>
                  I have read, understood and agree to all the examination rules, marking scheme, and guidelines stated above.
                </span>
              </label>
            )}

            {/* Actions */}
            <div style={{ display: "flex", gap: "12px", justifyContent: "space-between", alignItems: "center" }}>
              <button className="test-btn-details" onClick={handleBackToDashboard}>
                &larr; Back to Test Series
              </button>

              {isAttemptedLocked ? (
                (pastAttempt?.status === "Pending Evaluation" ||
                  pastAttempt?.is_pending_evaluation ||
                  ((Number(activeTest?.test_type) === 1 || Number(activeTest?.test_type) === 2) &&
                    !pastAttempt?.evaluated_by &&
                    !pastAttempt?.evaluated_at)) ? (
                  <button
                    type="button"
                    className="test-btn-start"
                    disabled
                    style={{
                      background: "#f59e0b",
                      color: "#ffffff",
                      padding: "12px 28px",
                      fontSize: "14px",
                      cursor: "not-allowed",
                      opacity: 0.92,
                    }}
                  >
                    <Clock size={16} />
                    <span>Test is Evaluating</span>
                  </button>
                ) : (
                  <button
                    className="test-btn-start"
                    style={{ background: "#059669", padding: "12px 28px", fontSize: "14px" }}
                    onClick={() => handleViewPastReport(pastAttempt)}
                  >
                    <BarChart2 size={16} />
                    <span>View Result</span>
                  </button>
                )
              ) : (
                <button
                  className="test-btn-start"
                  disabled={!agreedToTerms || !canStart}
                  onClick={() => handleStartExam(activeTest)}
                  style={{
                    opacity: agreedToTerms && canStart ? 1 : 0.5,
                    cursor: agreedToTerms && canStart ? "pointer" : "not-allowed",
                    padding: "12px 28px",
                    fontSize: "14px",
                  }}
                >
                  <Play size={16} />
                  <span>
                    {availStatus === "UPCOMING"
                      ? "Not Started Yet"
                      : availStatus === "EXPIRED"
                        ? "Test Window Closed"
                        : pastAttempt
                          ? "Re-attempt Test"
                          : "Start Test Now"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // -------------------------------------------------------------
  // RENDER: RESULTS & PERFORMANCE REPORT VIEW
  // -------------------------------------------------------------
  if (viewMode === "REPORT" && currentReport) {
    const isPendingEval =
      Boolean(currentReport.is_pending_evaluation) || currentReport.status === "Pending Evaluation";
    const isPassed = !isPendingEval && currentReport.score >= (currentReport.passing_marks || 20);

    return (
      <>
        <Header
          title="Candidate Performance Scorecard & Comprehensive Solutions"
          subtitle="Question-by-question analysis, accuracy metric, negative deduction, and detailed solutions"
        />

        <div className="page-body">
          <div className="report-container">
            {isPendingEval && (
              <div
                style={{
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  borderRadius: "12px",
                  padding: "14px 18px",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  color: "#92400e",
                }}
              >
                <Clock size={20} style={{ flexShrink: 0, marginTop: "2px", color: "#d97706" }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "2px" }}>
                    Result in Process — Pending Faculty Evaluation
                  </div>
                  <div style={{ fontSize: "13px", lineHeight: 1.5 }}>
                    Your test has been submitted successfully. Your Creative sheets are awaiting evaluation by the
                    assigned faculty. Non-Creative sections (if any) have been auto-graded, and your final score &amp;
                    All-India rank will appear once faculty evaluation is complete.
                  </div>
                </div>
              </div>
            )}

            {/* Hero Scorecard Card */}
            <div className="report-hero-card">
              <div className="report-hero-top">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                    <span className="test-exam-tag">{currentReport.exam_name || "Entrance Mock"}</span>
                    {isPendingEval ? (
                      <span
                        className="test-difficulty-pill"
                        style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a" }}
                      >
                        Result in Process
                      </span>
                    ) : isPassed ? (
                      <span className="test-difficulty-pill diff-easy">Passed Successfully</span>
                    ) : (
                      <span className="test-difficulty-pill diff-hard">Needs Improvement</span>
                    )}
                  </div>
                  <h1 className="report-hero-title">{currentReport.test_title}</h1>
                  <div style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                    Candidate: <b>{currentReport.student_name}</b> • Time Taken:{" "}
                    <b>{formatDurationText(currentReport.time_taken_seconds)}</b>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button className="test-btn-details" onClick={handleBackToDashboard}>
                    &larr; Back to Dashboard
                  </button>
                  {(() => {
                    const reportTestObj = testsList.find((t) => String(t.id) === String(currentReport.test_id));
                    const canReattemptReport = Boolean(reportTestObj?.allow_reattempt || currentReport?.allow_reattempt);
                    if (!canReattemptReport) return null;
                    return (
                      <button
                        className="test-btn-start"
                        onClick={() => {
                          if (reportTestObj) handleOpenDetails(reportTestObj);
                        }}
                      >
                        <RotateCcw size={15} />
                        <span>Practice Again</span>
                      </button>
                    );
                  })()}
                </div>
              </div>

              {/* Scorecard Metrics Grid */}
              <div className="report-score-row">
                <div className="report-score-box">
                  <span className="report-box-label">Score Obtained</span>
                  <span className="report-box-val" style={{ color: isPendingEval ? "#d97706" : "#ED571A" }}>
                    {isPendingEval ? (
                      <>
                        {Number(currentReport.score || 0) > 0 ? `${currentReport.score} ` : "In Process "}
                        <span style={{ fontSize: "13px", color: "#b45309", fontWeight: 600 }}>
                          {Number(currentReport.score || 0) > 0
                            ? `(Provisional / ${currentReport.total_marks})`
                            : `(Pending / ${currentReport.total_marks})`}
                        </span>
                      </>
                    ) : (
                      <>
                        {currentReport.score}{" "}
                        <span style={{ fontSize: "15px", color: "var(--text-muted)", fontWeight: 500 }}>
                          / {currentReport.total_marks}
                        </span>
                      </>
                    )}
                  </span>
                </div>

                <div className="report-score-box">
                  <span className="report-box-label">Percentage</span>
                  <span className="report-box-val">
                    {isPendingEval ? "Pending" : `${currentReport.percentage}%`}
                  </span>
                </div>

                <div className="report-score-box">
                  <span className="report-box-label">Accuracy Rate</span>
                  <span className="report-box-val" style={{ color: "#10b981" }}>
                    {currentReport.accuracy || 0}%
                  </span>
                </div>

                <div className="report-score-box">
                  <span className="report-box-label">Negative Marks Incurred</span>
                  <span className="report-box-val" style={{ color: currentReport.negative_penalty > 0 ? "#dc2626" : "#059669" }}>
                    -{currentReport.negative_penalty || 0}
                  </span>
                </div>
              </div>

              {/* Sub-breakdown Row */}
              <div className="report-sub-grid">
                <div>
                  Correct Answers: <b style={{ color: "#10b981" }}>{currentReport.correct_count}</b>
                </div>
                <div>
                  Incorrect Answers: <b style={{ color: "#ef4444" }}>{currentReport.incorrect_count}</b>
                </div>
                <div>
                  Unattempted: <b style={{ color: "var(--text-muted)" }}>{currentReport.unattempted_count}</b>
                </div>
              </div>
            </div>

            {/* Section-wise Performance Breakdown (if test has sections) */}
            {currentReport.section_performance?.length > 0 && (
              <div style={{ marginBottom: "24px" }}>
                <div style={{ fontSize: "15px", fontWeight: 800, color: "var(--text-main)", marginBottom: "12px" }}>
                  Section-wise Performance Breakdown
                </div>
                <div className="report-section-grid">
                  {currentReport.section_performance.map((sec, sIdx) => (
                    <div key={sec.section_id || sIdx} className="report-section-card">
                      <div style={{ fontSize: "13px", fontWeight: 800, color: "var(--text-main)", marginBottom: "6px" }}>
                        {sec.section_name}
                      </div>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#ED571A", marginBottom: "6px" }}>
                        {sec.score} <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 500 }}>/ {sec.max_marks}</span>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "var(--text-muted)", display: "flex", gap: "10px" }}>
                        <span style={{ color: "#10b981", fontWeight: 700 }}>✓ {sec.correct}</span>
                        <span style={{ color: "#ef4444", fontWeight: 700 }}>✗ {sec.incorrect}</span>
                        <span>• {sec.unattempted} Skip</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Question-Wise Solutions & Review */}
            <div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginBottom: "16px" }}>
                Detailed Question-by-Question Review & Explanations ({currentReport.review?.length || 0})
              </div>

              <div className="solutions-list">
                {(currentReport.review || []).map((q, idx) => {
                  return (
                    <div key={q.id || idx} className="solution-card">
                      <div className="solution-card-header">
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 800, fontSize: "14px", color: "var(--text-main)" }}>
                            Question {idx + 1}
                          </span>
                          {q.is_unattempted ? (
                            <span className="solution-status-pill" style={{ background: "#f1f5f9", color: "#64748b" }}>
                              Unattempted (0 Marks)
                            </span>
                          ) : q.is_descriptive ? (
                            <span className="solution-status-pill" style={{ background: "#fff5f0", color: "#c9440f" }}>
                              {q.evaluation_status || "Provisional Evaluated"} (+{q.marks_awarded} Marks)
                            </span>
                          ) : q.is_correct ? (
                            <span className="solution-status-pill" style={{ background: "#ecfdf5", color: "#047857" }}>
                              <Check size={12} style={{ display: "inline", marginRight: "3px" }} /> Correct (+{q.marks_awarded} Marks)
                            </span>
                          ) : (
                            <span className="solution-status-pill" style={{ background: "#fef2f2", color: "#dc2626" }}>
                              <X size={12} style={{ display: "inline", marginRight: "3px" }} /> Incorrect ({q.marks_awarded} Marks)
                            </span>
                          )}
                        </div>

                        <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
                          Max: {q.max_marks} Marks
                        </span>
                      </div>

                      {/* Comprehension Passage if present */}
                      {q.comprehension_passage && (
                        <div className="exam-comprehension-box" style={{ maxHeight: "180px", margin: "10px 0 14px" }}>
                          <div className="exam-comprehension-title">
                            <BookOpen size={13} />
                            <span>{q.comprehension_title || "Reading Passage"}</span>
                          </div>
                          <div
                            className="exam-comprehension-body exam-html-content"
                            dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(q.comprehension_passage) }}
                          />
                        </div>
                      )}

                      {/* Question Diagram if present */}
                      {q.svg_markup && (
                        <div className="exam-diagram-box" style={{ maxWidth: "380px", margin: "10px 0" }}>
                          {q.diagram_title && <div className="exam-diagram-title">{q.diagram_title}</div>}
                          <div dangerouslySetInnerHTML={{ __html: q.svg_markup }} />
                        </div>
                      )}

                      {/* Question Math Formula if present */}
                      {q.has_math && q.math_formula && (
                        <div className="math-formula-box" style={{ margin: "10px 0" }}>
                          <code>{q.math_formula}</code>
                        </div>
                      )}

                      {/* Question Text (supports HTML) */}
                      <div
                        className="exam-html-content"
                        style={{ fontSize: "14.5px", fontWeight: 600, color: "var(--text-main)", marginBottom: "16px", lineHeight: 1.5 }}
                        dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(q.question_text || "") }}
                      />

                      {/* Options for MCQ / MSQ / True False */}
                      {q.options && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "14px" }}>
                          {Object.keys(q.options).map((optKey) => {
                            const optText = q.options[optKey];
                            if (!optText) return null;

                            const correctTokens = String(q.correct_answer || "")
                              .split(/[,;]/)
                              .map((x) => x.trim().toUpperCase())
                              .filter(Boolean);
                            const isCorrectOpt = correctTokens.includes(optKey.toUpperCase());
                            const isStudentOpt = Array.isArray(q.student_answer)
                              ? q.student_answer.map((x) => String(x).toUpperCase()).includes(optKey.toUpperCase())
                              : String(q.student_answer || "").toUpperCase() === optKey.toUpperCase();

                            let borderColor = "var(--border)";
                            let bgColor = "var(--bg-card)";
                            if (isCorrectOpt) {
                              borderColor = "#10b981";
                              bgColor = "rgba(16, 185, 129, 0.08)";
                            } else if (isStudentOpt && !isCorrectOpt) {
                              borderColor = "#ef4444";
                              bgColor = "rgba(239, 68, 68, 0.08)";
                            }

                            return (
                              <div
                                key={optKey}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  padding: "10px 14px",
                                  borderRadius: "8px",
                                  border: `1.5px solid ${borderColor}`,
                                  background: bgColor,
                                  fontSize: "13px",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                  <b style={{ color: "var(--text-main)" }}>({optKey})</b>
                                  <span
                                    className="exam-html-content"
                                    style={{ color: "var(--text-main)" }}
                                    dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(optText) }}
                                  />
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11.5px", fontWeight: 700 }}>
                                  {isStudentOpt && (
                                    <span style={{ color: isCorrectOpt ? "#059669" : "#dc2626" }}>
                                      Your Selection
                                    </span>
                                  )}
                                  {isCorrectOpt && (
                                    <span style={{ color: "#059669", display: "flex", alignItems: "center", gap: "3px" }}>
                                      <CheckCircle2 size={14} /> Correct Option
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* INTEGER / ONE_WORD Answer Comparison */}
                      {!q.options && !q.is_descriptive && typeof q.student_answer !== "object" && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "12px",
                            background: "var(--bg-subtle)",
                            padding: "12px 14px",
                            borderRadius: "10px",
                            marginBottom: "14px",
                            fontSize: "13px",
                          }}
                        >
                          <div>
                            <span style={{ color: "var(--text-muted)" }}>Your Answer: </span>
                            <b style={{ color: q.is_unattempted ? "var(--text-muted)" : q.is_correct ? "#059669" : "#dc2626" }}>
                              {q.is_unattempted ? "Not Attempted" : String(q.student_answer)}
                            </b>
                          </div>
                          <div>
                            <span style={{ color: "var(--text-muted)" }}>Official Answer: </span>
                            <b style={{ color: "#059669" }}>
                              {q.correct_answer}
                              {q.answer_range_min !== null && q.answer_range_min !== undefined && q.answer_range_max !== null && q.answer_range_max !== undefined
                                ? ` (Accepted Range: ${q.answer_range_min} – ${q.answer_range_max})`
                                : ""}
                            </b>
                          </div>
                        </div>
                      )}

                      {/* Descriptive/Sketch response display */}
                      {(q.is_descriptive || q.type === "CREATIVE" || (q.student_answer && typeof q.student_answer === "object")) &&
                        q.student_answer && (() => {
                          const ansObj = typeof q.student_answer === "object" ? q.student_answer : { text: q.student_answer };
                          const submittedNote = String(ansObj?.note || ansObj?.text || "").trim();
                          const submittedUrl = resolveAttachmentUrl(ansObj?.fileUrl || ansObj?.image || "");
                          const submittedName = ansObj?.fileName || "Submitted_Answer.pdf";
                          const isPdf =
                            Boolean(submittedUrl) &&
                            (String(ansObj?.fileType || "").includes("pdf") ||
                              String(submittedName).toLowerCase().endsWith(".pdf") ||
                              submittedUrl.toLowerCase().includes(".pdf"));

                          return (
                            <div
                              style={{
                                background: "var(--bg-subtle)",
                                padding: "14px",
                                borderRadius: "10px",
                                marginBottom: "12px",
                                fontSize: "13px",
                              }}
                            >
                              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "6px" }}>
                                Your Submitted Answer:
                              </div>
                              {submittedNote && (
                                <div style={{ whiteSpace: "pre-line", marginBottom: submittedUrl ? "10px" : 0 }}>
                                  {submittedNote}
                                </div>
                              )}

                              {submittedUrl ? (
                                isPdf ? (
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", padding: "10px 12px", background: "#ffffff", border: "1px solid var(--border, #e2e8f0)", borderRadius: "8px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, color: "#3B3936" }}>
                                      <FileText size={16} color="#ED571A" />
                                      <span>{submittedName}</span>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                      <a
                                        href={submittedUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "5px",
                                          background: "#ED571A",
                                          color: "#ffffff",
                                          padding: "6px 12px",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          fontWeight: 700,
                                          textDecoration: "none",
                                        }}
                                      >
                                        <FileText size={13} />
                                        Preview PDF
                                      </a>
                                      <a
                                        href={submittedUrl}
                                        download={submittedName}
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "5px",
                                          background: "#f1f5f9",
                                          color: "#4a4844",
                                          padding: "6px 12px",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          fontWeight: 700,
                                          textDecoration: "none",
                                        }}
                                      >
                                        Download
                                      </a>
                                    </div>
                                  </div>
                                ) : (
                                  <a href={submittedUrl} target="_blank" rel="noopener noreferrer">
                                    <img
                                      src={submittedUrl}
                                      alt={submittedName}
                                      style={{ maxHeight: "200px", borderRadius: "8px", border: "1px solid var(--border)" }}
                                    />
                                  </a>
                                )
                              ) : !submittedNote ? (
                                <div style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No file uploaded</div>
                              ) : null}
                            </div>
                          );
                        })()}

                      {/* Teacher Remark & Checked / Marked Sheet (Structured Single Row) */}
                      {(q.faculty_feedback || q.checked_file_url) && (() => {
                        const fileUrl = q.checked_file_url ? resolveAttachmentUrl(q.checked_file_url) : "";
                        const isPdf = q.checked_file_url
                          ? /\.pdf($|\?)/i.test(q.checked_file_url) || /\.pdf$/i.test(q.checked_file_name || "")
                          : false;
                        return (
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns:
                                q.faculty_feedback && q.checked_file_url
                                  ? "repeat(auto-fit, minmax(260px, 1fr))"
                                  : "1fr",
                              gap: "12px",
                              alignItems: "stretch",
                              marginBottom: "12px",
                            }}
                          >
                            {q.checked_file_url && (
                              <div
                                style={{
                                  background: "#fff5f0",
                                  border: "1px solid #ffc4a8",
                                  borderLeft: "4px solid #ED571A",
                                  padding: "12px 14px",
                                  borderRadius: "8px",
                                  fontSize: "13px",
                                  display: "flex",
                                  flexDirection: "column",
                                  justifyContent: "center",
                                  gap: "8px",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                                  <div style={{ minWidth: 0, flex: "1 1 140px" }}>
                                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#b33a0b", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "3px" }}>
                                      Checked / Marked Sheet
                                    </div>
                                    <div
                                      title={q.checked_file_name || "Marked_Evaluation_Sheet.pdf"}
                                      style={{
                                        fontSize: "12.5px",
                                        color: "#3B3936",
                                        fontWeight: 600,
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {q.checked_file_name || "Marked_Evaluation_Sheet.pdf"}
                                    </div>
                                  </div>
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "6px",
                                      background: "#ED571A",
                                      color: "#ffffff",
                                      padding: "7px 12px",
                                      borderRadius: "6px",
                                      fontSize: "12px",
                                      fontWeight: 700,
                                      textDecoration: "none",
                                      whiteSpace: "nowrap",
                                      flexShrink: 0,
                                    }}
                                  >
                                    <FileText size={13} />
                                    {isPdf ? "View Marked PDF" : "View Marked Sheet"}
                                  </a>
                                </div>
                                {!isPdf && (
                                  <div>
                                    <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                                      <img
                                        src={fileUrl}
                                        alt="Checked answer sheet"
                                        style={{ maxHeight: "180px", borderRadius: "8px", border: "1px solid #ffc4a8" }}
                                      />
                                    </a>
                                  </div>
                                )}
                              </div>
                            )}

                            {q.faculty_feedback && (
                              <div
                                style={{
                                  background: "#f0fdf4",
                                  border: "1px solid #bbf7d0",
                                  borderLeft: "4px solid #16a34a",
                                  padding: "12px 14px",
                                  borderRadius: "8px",
                                  fontSize: "13px",
                                  display: "flex",
                                  flexDirection: "column",
                                  justifyContent: "center",
                                }}
                              >
                                <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "4px" }}>
                                  Teacher&apos;s Remark
                                </div>
                                <div style={{ color: "#14532d", whiteSpace: "pre-line", lineHeight: 1.5 }}>
                                  {q.faculty_feedback}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Model Answer (if descriptive) */}
                      {q.model_answer && (
                        <div
                          style={{
                            background: "var(--bg-subtle)",
                            padding: "12px 14px",
                            borderRadius: "8px",
                            marginBottom: "10px",
                            fontSize: "12.5px",
                            borderLeft: "3px solid #ED571A",
                          }}
                        >
                          <b style={{ color: "var(--text-main)" }}>Benchmark Model Answer:</b>
                          <div style={{ marginTop: "4px", whiteSpace: "pre-line", color: "var(--text-secondary)" }}>
                            {q.model_answer}
                          </div>
                        </div>
                      )}

                      {/* Explanation Box */}
                      {q.explanation && (
                        <div className="solution-explanation-box">
                          <b>Pedagogical Concept & Explanation:</b>
                          <div
                            className="exam-html-content"
                            style={{ marginTop: "4px" }}
                            dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(q.explanation) }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // -------------------------------------------------------------
  // RENDER: DASHBOARD VIEW (Default)
  // -------------------------------------------------------------
  return (
    <>
      <Header
        title="Test Series & Examination Module"
        subtitle="Practice real-time course tests, track section performance, and review solutions"
      />

      <div className="page-body">
  

        {/* KPI Metric Cards (Clickable Filters) */}
        <div className="test-kpi-grid">
          <div
            className="test-kpi-card"
            role="button"
            tabIndex={0}
            onClick={() => {
              setActiveTab("ALL");
              setScoreSort(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setActiveTab("ALL");
                setScoreSort(null);
              }
            }}
            style={{
              cursor: "pointer",
              border: activeTab === "ALL" && !scoreSort ? "2px solid #ED571A" : undefined,
              boxShadow: activeTab === "ALL" && !scoreSort ? "0 4px 14px rgba(237, 87, 26, 0.14)" : undefined,
              transition: "all 0.15s ease",
            }}
            title="Show all published tests"
          >
            <div className="test-kpi-info">
              <span className="test-kpi-label">Published Tests</span>
              <span className="test-kpi-val">{totalAvailable}</span>
              <span className="test-kpi-sub">Active Course Series</span>
            </div>
            <div className="test-kpi-icon-wrap" style={{ background: "#fff5f0", color: "#ED571A" }}>
              <FileText size={20} />
            </div>
          </div>

          <div
            className="test-kpi-card"
            role="button"
            tabIndex={0}
            onClick={() => {
              setActiveTab("COMPLETED");
              setScoreSort(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setActiveTab("COMPLETED");
                setScoreSort(null);
              }
            }}
            style={{
              cursor: "pointer",
              border: activeTab === "COMPLETED" && !scoreSort ? "2px solid #059669" : undefined,
              boxShadow: activeTab === "COMPLETED" && !scoreSort ? "0 4px 14px rgba(5, 150, 105, 0.14)" : undefined,
              transition: "all 0.15s ease",
            }}
            title="Filter completed / attempted tests"
          >
            <div className="test-kpi-info">
              <span className="test-kpi-label">Tests Attempted</span>
              <span className="test-kpi-val">{attemptedCount}</span>
              <span className="test-kpi-sub">Completed Papers</span>
            </div>
            <div className="test-kpi-icon-wrap" style={{ background: "#ecfdf5", color: "#059669" }}>
              <CheckCircle size={20} />
            </div>
          </div>

          <div
            className="test-kpi-card"
            role="button"
            tabIndex={0}
            onClick={() => {
              setActiveTab("COMPLETED");
              setScoreSort("AVG");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setActiveTab("COMPLETED");
                setScoreSort("AVG");
              }
            }}
            style={{
              cursor: "pointer",
              border: activeTab === "COMPLETED" && scoreSort === "AVG" ? "2px solid #d97706" : undefined,
              boxShadow: activeTab === "COMPLETED" && scoreSort === "AVG" ? "0 4px 14px rgba(217, 119, 6, 0.14)" : undefined,
              transition: "all 0.15s ease",
            }}
            title="Filter attempted tests sorted by percentage"
          >
            <div className="test-kpi-info">
              <span className="test-kpi-label">Average Score</span>
              <span className="test-kpi-val">{avgScore}%</span>
              <span className="test-kpi-sub">Across All Attempts</span>
            </div>
            <div className="test-kpi-icon-wrap" style={{ background: "#fef3c7", color: "#d97706" }}>
              <BarChart2 size={20} />
            </div>
          </div>

          <div
            className="test-kpi-card"
            role="button"
            tabIndex={0}
            onClick={() => {
              setActiveTab("COMPLETED");
              setScoreSort("TOP");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setActiveTab("COMPLETED");
                setScoreSort("TOP");
              }
            }}
            style={{
              cursor: "pointer",
              border: activeTab === "COMPLETED" && scoreSort === "TOP" ? "2px solid #ED571A" : undefined,
              boxShadow: activeTab === "COMPLETED" && scoreSort === "TOP" ? "0 4px 14px rgba(237, 87, 26, 0.14)" : undefined,
              transition: "all 0.15s ease",
            }}
            title="Filter attempted tests sorted by top score"
          >
            <div className="test-kpi-info">
              <span className="test-kpi-label">Top Score</span>
              <span className="test-kpi-val">{highestScore}</span>
              <span className="test-kpi-sub">Highest Marks Scored</span>
            </div>
            <div className="test-kpi-icon-wrap" style={{ background: "#f5f3ff", color: "#ED571A" }}>
              <Award size={20} />
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="test-filter-bar">
          {/* Status Tabs */}
          <div className="test-tab-pills">
            <button
              className={`test-tab-btn ${activeTab === "ALL" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("ALL");
                setScoreSort(null);
              }}
            >
              All Tests ({testsList.length})
            </button>
            <button
              className={`test-tab-btn ${activeTab === "AVAILABLE" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("AVAILABLE");
                setScoreSort(null);
              }}
            >
              Available
            </button>
            <button
              className={`test-tab-btn ${activeTab === "UPCOMING" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("UPCOMING");
                setScoreSort(null);
              }}
            >
              Upcoming
            </button>
            <button
              className={`test-tab-btn ${activeTab === "COMPLETED" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("COMPLETED");
                setScoreSort(null);
              }}
            >
              Completed ({attemptedCount})
            </button>
          </div>

          {/* Search & Dropdown Filters */}
          <div className="test-filter-controls">
            {/* Search Input */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "var(--bg-subtle, #f1f5f9)",
                border: "1px solid var(--border, #cbd5e1)",
                borderRadius: "8px",
                padding: "6px 12px",
              }}
            >
              <Search size={15} color="#94a3b8" />
              <input
                type="text"
                placeholder="Search test or section..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontSize: "12.5px",
                  color: "var(--text-main)",
                  width: "150px",
                }}
              />
              {searchQuery && (
                <X
                  size={14}
                  style={{ cursor: "pointer", color: "#94a3b8" }}
                  onClick={() => setSearchQuery("")}
                />
              )}
            </div>

            {/* Batch Select (if multiple enrolled batches exist) */}
            {data.meta?.batches?.length > 1 && (
              <select
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                className="test-tab-btn"
                style={{ outline: "none", cursor: "pointer" }}
              >
                <option value="ALL">All Enrolled Batches</option>
                {data.meta.batches.map((b) => (
                  <option key={b.batch_id || b.batch_name} value={b.batch_id || b.batch_name}>
                    {b.batch_name}
                  </option>
                ))}
              </select>
            )}

            {/* Course Select */}
            {data.meta?.courses?.length > 0 && (
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="test-tab-btn"
                style={{ outline: "none", cursor: "pointer" }}
              >
                <option value="ALL">All Courses</option>
                {data.meta.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {/* Section Select */}
            {data.meta?.sections?.length > 0 && (
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="test-tab-btn"
                style={{ outline: "none", cursor: "pointer" }}
              >
                <option value="ALL">All Sections</option>
                {data.meta.sections.map((secName) => (
                  <option key={secName} value={secName}>
                    {secName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Test Cards Grid */}
        {loading ? (
          <div className="empty-box" style={{ padding: "40px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>
              Synchronizing Test Series Papers...
            </div>
          </div>
        ) : filteredTests.length === 0 ? (
          <div className="empty-box" style={{ padding: "50px 20px" }}>
            <Award size={44} className="empty-icon" />
            <div className="empty-title">
              {data.enrolledBatches?.length > 0
                ? "No Tests Published for Your Batch Yet"
                : "No Enrolled Batch Found"}
            </div>
            <div className="empty-desc">
              {searchQuery || selectedCourse !== "ALL" || selectedBatch !== "ALL" || selectedSection !== "ALL"
                ? "No tests match your selected filter options. Try adjusting search or filters."
                : data.enrolledBatches?.length > 0
                  ? `You are enrolled in ${data.enrolledBatches.map((b) => b.batch_name).filter(Boolean).join(", ")}. Any test series published specifically for your batch will appear here automatically.`
                  : "Your student profile does not have an active batch enrollment. Please contact administration."}
            </div>
          </div>
        ) : (
          <div className="ts-student-table-card">
            {/* Table Top Bar: Record Range & Pagination */}
            <div className="ts-student-table-topbar">
              <div className="ts-student-showing">
                Showing{" "}
                <strong>{filteredTests.length === 0 ? 0 : startIdx + 1}</strong> to{" "}
                <strong>{Math.min(startIdx + pageSize, filteredTests.length)}</strong> of{" "}
                <strong>{filteredTests.length}</strong> tests
              </div>

              <div className="ts-student-pagination-controls">
                <select
                  className="ts-student-pagesize-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) || 15);
                    setCurrentPage(1);
                  }}
                  aria-label="Tests per page"
                >
                  <option value={10}>10 / page</option>
                  <option value={15}>15 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>

                <div className="ts-student-pager">
                  <button
                    type="button"
                    className="ts-pager-btn"
                    disabled={safeCurrentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="ts-pager-indicator">
                    {safeCurrentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="ts-pager-btn"
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Structured Data Table */}
            <div className="ts-student-table-responsive">
              <table className="ts-student-table">
                <thead>
                  <tr>
                    <th className="ts-st-col-sn">#</th>
                    <th className="ts-st-col-title">Test Series</th>
                    <th className="ts-st-col-course">Course &amp; Batch</th>
                    <th className="ts-st-col-specs">Specifications</th>
                    <th className="ts-st-col-status">Status / Score</th>
                    <th className="ts-st-col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTests.map((test, idx) => {
                    const attempt = attemptsList.find((att) => String(att.test_id) === String(test.id));
                    const availStatus = test.availability_status || "AVAILABLE";
                    const uniqueSectionNames = [];
                    const seenSecNames = new Set();
                    for (const s of test.sections || []) {
                      const secName = String(s.section_name || "").trim();
                      const secKey = secName.toLowerCase();
                      if (secName && !seenSecNames.has(secKey)) {
                        seenSecNames.add(secKey);
                        uniqueSectionNames.push(secName);
                      }
                    }
                    const sectionList = uniqueSectionNames.join(", ");

                    const isCreativeOrMixedCard =
                      Number(test.test_type) === 1 ||
                      Number(test.test_type) === 2 ||
                      String(test.test_type_label || "").toLowerCase().includes("creative") ||
                      String(test.sections || "").toLowerCase().includes("creative");
                    const isAttemptPendingEval = Boolean(
                      attempt &&
                        (attempt.status === "Pending Evaluation" ||
                          attempt.is_pending_evaluation ||
                          (isCreativeOrMixedCard && !attempt.evaluated_by && !attempt.evaluated_at))
                    );

                    const rowAccentColor =
                      availStatus === "EXPIRED"
                        ? "#94a3b8"
                        : isAttemptPendingEval || availStatus === "UPCOMING"
                          ? "#f59e0b"
                          : attempt
                            ? "#10b981"
                            : "#ED571A";

                    return (
                      <tr key={test.id} className="ts-student-row">
                        {/* 1. Serial Number + Left Status Accent */}
                        <td className="ts-st-col-sn" style={{ position: "relative" }}>
                          <span
                            className="ts-st-row-strip"
                            style={{ backgroundColor: rowAccentColor }}
                          />
                          <span className="ts-st-sn-num">{startIdx + idx + 1}</span>
                        </td>

                        {/* 2. Test Title & Sections */}
                        <td className="ts-st-col-title">
                          <div className="ts-st-title-stack">
                            <span
                              className="ts-st-title-text"
                              title={test.test_name || test.title}
                              onClick={() => handleOpenDetails(test)}
                            >
                              {test.test_name || test.title}
                            </span>
                            <span className="ts-st-sub-text" title={sectionList || "General"}>
                              Sections: <strong>{sectionList || "General"}</strong>
                            </span>
                          </div>
                        </td>

                        {/* 3. Course & Batch */}
                        <td className="ts-st-col-course">
                          <div className="ts-st-course-stack">
                            <span className="ts-st-course-pill">
                              {test.course_name || "Course Test"}
                            </span>
                            {test.batch_name ? (
                              <span className="ts-st-batch-text">
                                <Users size={11} />
                                <span>{test.batch_name}</span>
                              </span>
                            ) : test.is_enrolled ? (
                              <span className="ts-st-batch-text">Enrolled Batch</span>
                            ) : null}
                          </div>
                        </td>

                        {/* 4. Specifications */}
                        <td className="ts-st-col-specs">
                          <div className="ts-st-specs-stack">
                            <span className="ts-st-spec-line">
                              <HelpCircle size={12} />
                              <strong>{test.total_questions || 0}</strong> Qs
                              <span className="ts-st-dot">•</span>
                              <Clock size={12} />
                              <strong>{test.duration_minutes || 60}</strong> Mins
                            </span>
                            <span className="ts-st-spec-line ts-st-spec-muted">
                              <Award size={12} />
                              <span>{test.total_marks || 0} Marks</span>
                              <span className="ts-st-dot">•</span>
                              <span>
                                {test.negative_marking > 0 ? `-${test.negative_marking} Neg` : "No Neg"}
                              </span>
                            </span>
                          </div>
                        </td>

                        {/* 5. Status & Score */}
                        <td className="ts-st-col-status">
                          <div className="ts-st-status-stack">
                            <div className="ts-st-status-badges">
                              <span
                                className={`ts-st-avail-pill ${
                                  availStatus === "UPCOMING"
                                    ? "is-upcoming"
                                    : availStatus === "EXPIRED"
                                      ? "is-expired"
                                      : "is-live"
                                }`}
                              >
                                {availStatus === "UPCOMING" ? "Upcoming" : availStatus === "EXPIRED" ? "Closed" : "Live"}
                              </span>
                              {attempt && (
                                <span
                                  className={`ts-st-attempt-pill ${
                                    isAttemptPendingEval ? "is-evaluating" : "is-attempted"
                                  }`}
                                >
                                  {isAttemptPendingEval ? "Evaluating" : "Attempted"}
                                </span>
                              )}
                            </div>
                            {attempt ? (
                              <span className="ts-st-score-line">
                                {isAttemptPendingEval
                                  ? "Evaluation in process"
                                  : `Score: ${attempt.score} (${attempt.percentage}%)`}
                                {Number(attempt.time_taken_seconds || 0) > 0
                                  ? ` • ${formatDurationText(attempt.time_taken_seconds)}`
                                  : ""}
                              </span>
                            ) : (
                              <span className="ts-st-score-line ts-st-unattempted">
                                Not attempted yet
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 6. Actions */}
                        <td className="ts-st-col-actions">
                          <div className="ts-st-actions-wrap">
                            <button
                              type="button"
                              className="ts-st-btn ts-st-btn-details"
                              onClick={() => handleOpenDetails(test)}
                              title="View test instructions & details"
                            >
                              <Eye size={13} />
                              <span>Details</span>
                            </button>

                            {attempt ? (
                              <>
                                {isAttemptPendingEval ? (
                                  <button
                                    type="button"
                                    className="ts-st-btn ts-st-btn-eval"
                                    disabled
                                    title="Your test is currently being evaluated by the teacher"
                                  >
                                    <Clock size={13} />
                                    <span>Evaluating</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="ts-st-btn ts-st-btn-report"
                                    onClick={() => handleViewPastReport(attempt)}
                                    title="View Result & Solutions"
                                  >
                                    <BarChart2 size={13} />
                                    <span>Report</span>
                                  </button>
                                )}
                                {Boolean(test.allow_reattempt) && availStatus === "AVAILABLE" && (
                                  <button
                                    type="button"
                                    className="ts-st-btn ts-st-btn-primary"
                                    onClick={() => handleOpenDetails(test)}
                                    title="Re-attempt this test"
                                  >
                                    <RotateCcw size={13} />
                                    <span>Re-attempt</span>
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                className="ts-st-btn ts-st-btn-primary"
                                disabled={availStatus !== "AVAILABLE"}
                                onClick={() => handleOpenDetails(test)}
                              >
                                <Play size={13} />
                                <span>
                                  {availStatus === "UPCOMING"
                                    ? "Upcoming"
                                    : availStatus === "EXPIRED"
                                      ? "Closed"
                                      : "Start Test"}
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default TestSeriesPage;
