import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  BookOpen,
  Calendar,
  Clock,
  Award,
  FileText,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Download,
  Filter,
  Sparkles,
  Layers,
  ChevronRight,
  RotateCw,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import "./CoursesView.css";

// Reusable Filter Card
function FilterCard({ active, title, count, subtitle, onClick, upcoming }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        height: "82px",
        minWidth: "200px",
        maxWidth: "240px",
        flex: "1 1 200px",
        borderRadius: "14px",
        padding: "12px 14px",
        textAlign: "left",
        cursor: "pointer",
        transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
        border: active ? "2px solid #2563eb" : "1px solid #e2e8f0",
        background: active ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)" : "#ffffff",
        color: active ? "#ffffff" : "#0f172a",
        boxShadow: active
          ? "0 4px 14px rgba(37, 99, 235, 0.28)"
          : "0 1px 3px rgba(0, 0, 0, 0.04)",
      }}
    >
      <div style={{ display: "flex", width: "100%", alignItems: "flex-start", justifyContent: "space-between", gap: "8px" }}>
        <span
          style={{
            fontSize: "14px",
            fontWeight: 700,
            lineHeight: "18px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          {title}
          {upcoming && (
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "9999px",
                backgroundColor: "#f97316",
                display: "inline-block",
              }}
              title="Upcoming"
            />
          )}
        </span>

        <span
          style={{
            fontSize: "11px",
            fontWeight: 800,
            padding: "2px 8px",
            borderRadius: "9999px",
            lineHeight: 1,
            backgroundColor: active ? "rgba(255, 255, 255, 0.22)" : "#f1f5f9",
            color: active ? "#ffffff" : "#475569",
          }}
        >
          {count}
        </span>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: "11.5px",
          fontWeight: 500,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          color: active ? "rgba(255, 255, 255, 0.9)" : "#64748b",
        }}
      >
        {subtitle}
        {upcoming && (
          <span style={{ fontWeight: 700, color: active ? "#ffedd5" : "#f97316", marginLeft: "4px" }}>
            UPCOMING
          </span>
        )}
      </p>
    </button>
  );
}

// Reusable Section Container
function FilterSection({ title, description, badge, children }) {
  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "16px",
        padding: "18px 20px",
        marginBottom: "16px",
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.02)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
        <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.01em" }}>
          {title}
        </h3>
        {badge && (
          <span
            style={{
              fontSize: "11px",
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: "6px",
              background: "#eff6ff",
              color: "#2563eb",
              border: "1px solid #bfdbfe",
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {description && (
        <p style={{ margin: "0 0 14px 0", fontSize: "12.5px", color: "#64748b" }}>
          {description}
        </p>
      )}
      <div style={{ height: "1px", background: "#f1f5f9", marginBottom: "14px" }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
        {children}
      </div>
    </div>
  );
}

const DEFAULT_EXAMS = [
  {
    name: "NID DAT",
    subtitle: "Design Aptitude Test (B.Des & M.Des)",
    totalCount: 16,
    subjects: [
      {
        name: "DAT Prelims",
        subtitle: "Objective & Subjective Paper",
        count: 10,
        papers: [
          { name: "DAT Prelims Mock Papers", count: 6, subtitle: "Full-Length Mocks" },
          { name: "Sectional Practice", count: 4, subtitle: "Theme & Logic Drills" },
        ],
      },
      {
        name: "DAT Mains",
        subtitle: "Studio Test & Portfolio",
        count: 6,
        papers: [
          { name: "Studio Test Simulation", count: 4, subtitle: "Material Handling" },
          { name: "Portfolio & Interview Prep", count: 2, subtitle: "Personal Review" },
        ],
      },
    ],
  },
  {
    name: "NIFT Entrance Exam",
    subtitle: "B.Des / B.FTech / M.Des",
    totalCount: 18,
    subjects: [
      {
        name: "General Ability Test (GAT)",
        subtitle: "Quantitative, English & Analytical",
        count: 8,
        papers: [
          { name: "Full Length Mock Tests", count: 5, subtitle: "120 Mins Timed Mocks" },
          { name: "Quantitative Drills", count: 3, subtitle: "Topic-wise speed tests" },
        ],
      },
      {
        name: "Creative Ability Test (CAT)",
        subtitle: "Drawing, Visualization & Perspective",
        count: 6,
        papers: [
          { name: "Perspective & Spatial Mock", count: 4, subtitle: "Grid & Scene Composition" },
          { name: "Product Design Concepts", count: 2, subtitle: "Object & Poster Sketches" },
        ],
      },
      {
        name: "Situation Test",
        subtitle: "3D Model Making & Write-up",
        count: 4,
        papers: [
          { name: "Material Model Challenges", count: 4, subtitle: "Clay, Wire & Sheet Tests" },
        ],
      },
    ],
  },
  {
    name: "UCEED / CEED",
    subtitle: "IIT Bombay Design Entrance",
    totalCount: 12,
    subjects: [
      {
        name: "Part A (Computer-Based)",
        subtitle: "NAT, MSQ & MCQ Section",
        count: 7,
        papers: [
          { name: "Complete Part A Simulation", count: 4, subtitle: "Full NAT + MSQ Mocks" },
          { name: "Visual Ability & Observation", count: 3, subtitle: "Puzzles & Mental Rotation" },
        ],
      },
      {
        name: "Part B (Sketching)",
        subtitle: "Drawing & Creative Design Paper",
        count: 5,
        papers: [
          { name: "Perspective Drawing Mocks", count: 3, subtitle: "Human Figure & Environments" },
          { name: "Design Problem Solving", count: 2, subtitle: "Storyboard & Concept Prompts" },
        ],
      },
    ],
  },
  {
    name: "NATA / JEE Main Paper 2",
    subtitle: "Architecture & Planning Entrance",
    totalCount: 14,
    subjects: [
      {
        name: "Aptitude & Architectural Awareness",
        subtitle: "History, Theory & Visual Logic",
        count: 8,
        papers: [
          { name: "Full Length NATA Mocks", count: 5, subtitle: "Computer-Adaptive Format" },
          { name: "Architectural GK & Logic", count: 3, subtitle: "Famous Structures & Visuals" },
        ],
      },
      {
        name: "Drawing & Mathematics",
        subtitle: "JEE Paper 2 Section",
        count: 6,
        papers: [
          { name: "Drawing & 2D/3D Composition", count: 4, subtitle: "Memory & Perspective Sketch" },
          { name: "Mathematics Section Tests", count: 2, subtitle: "12th Standard Syllabus" },
        ],
      },
    ],
  },
];

const generateFallbackMockTests = (examName, subjectName, paperName) => [
  {
    id: 1,
    title: `${examName || "Target"} - All India Grand Mock Test 01`,
    exam_name: examName,
    subject_name: subjectName,
    classification_name: paperName,
    paper_format: "online",
    paper_scope: "Free",
    duration_mins: 180,
    total_marks: 100,
    total_questions: 65,
    difficulty: "Medium",
    tags: ["High Yield", "AIR Predictor", "Latest Syllabus"],
    instructions: "Strict timer simulation with live negative marking as per official exam guidelines.",
  },
  {
    id: 2,
    title: `${examName || "Target"} - Sectional Speed Booster 02`,
    exam_name: examName,
    subject_name: subjectName,
    classification_name: paperName,
    paper_format: "online",
    paper_scope: "Pro",
    duration_mins: 90,
    total_marks: 50,
    total_questions: 35,
    difficulty: "Hard",
    tags: ["Time Management", "Advanced Questions"],
    instructions: "Focus on speed and accuracy. Review question-level analytics post completion.",
  },
  {
    id: 3,
    title: `${examName || "Target"} - Previous Year Benchmark Series 2024`,
    exam_name: examName,
    subject_name: subjectName,
    classification_name: paperName,
    paper_format: "offline",
    paper_scope: "Free",
    duration_mins: 180,
    total_marks: 100,
    total_questions: 60,
    difficulty: "Medium",
    tags: ["PYQ Analysis", "Printable OMR / Sheet"],
    instructions: "Includes detailed video solutions and official scoring rubric breakdown.",
  },
];

export default function TestSeriesPage() {
  const [examData, setExamData] = useState(DEFAULT_EXAMS);
  const [selectedExam, setSelectedExam] = useState("NID DAT");
  const [selectedSubject, setSelectedSubject] = useState("DAT Prelims");
  const [selectedPaper, setSelectedPaper] = useState("DAT Prelims Mock Papers");

  const [searchQuery, setSearchQuery] = useState("");
  const [paperFormat, setPaperFormat] = useState("all");
  const [paperScope, setPaperScope] = useState("All");

  const [mockTests, setMockTests] = useState([]);
  const [loadingStructure, setLoadingStructure] = useState(false);
  const [loadingTests, setLoadingTests] = useState(false);

  // 1. Fetch Dynamic Exam Structure from backend
  const fetchStructure = useCallback(async () => {
    try {
      const res = await lmsAPI.getTestSeriesStructure();
      if (res.data?.success && Array.isArray(res.data.exams) && res.data.exams.length > 0) {
        const exams = res.data.exams;
        setExamData(exams);

        // Default to first exam if not selected
        setSelectedExam((prev) => {
          const match = exams.find((e) => e.name.toLowerCase() === prev?.toLowerCase());
          return match ? match.name : exams[0].name;
        });
      }
    } catch (err) {
      console.warn("Using default test series structure:", err?.message || err);
    }
  }, []);

  useEffect(() => {
    fetchStructure();
  }, [fetchStructure]);

  // Derived current exam, subjects, and classifications
  const currentExam = useMemo(() => {
    return (
      examData.find((exam) => exam.name.toLowerCase() === selectedExam.toLowerCase()) ||
      examData[0] ||
      { subjects: [] }
    );
  }, [examData, selectedExam]);

  const subjects = useMemo(() => currentExam.subjects || [], [currentExam]);

  // When exam changes, set first subject if current not in list
  useEffect(() => {
    if (subjects.length > 0) {
      const exists = subjects.some((s) => s.name.toLowerCase() === selectedSubject.toLowerCase());
      if (!exists) {
        setSelectedSubject(subjects[0].name);
      }
    } else {
      setSelectedSubject("");
    }
  }, [subjects, selectedSubject]);

  const currentSubject = useMemo(() => {
    return (
      subjects.find((subject) => subject.name.toLowerCase() === selectedSubject.toLowerCase()) ||
      subjects[0] ||
      { papers: [] }
    );
  }, [subjects, selectedSubject]);

  const papers = useMemo(() => currentSubject.papers || [], [currentSubject]);

  // When subject changes, set first paper classification if current not in list
  useEffect(() => {
    if (papers.length > 0) {
      const exists = papers.some((p) => p.name.toLowerCase() === selectedPaper.toLowerCase());
      if (!exists) {
        setSelectedPaper(papers[0].name);
      }
    } else {
      setSelectedPaper("");
    }
  }, [papers, selectedPaper]);

  // 2. Fetch mock tests dynamically matching current selections
  const fetchMockTests = useCallback(async () => {
    if (!currentExam?.name) return;
    setLoadingTests(true);
    try {
      const params = {
        exam: currentExam.name,
      };

      if (currentSubject?.name) {
        params.subject = currentSubject.name;
      }
      if (selectedPaper && selectedPaper !== "all") {
        params.paper = selectedPaper;
      }
      if (paperFormat && paperFormat !== "all") {
        params.format = paperFormat;
      }
      if (paperScope && paperScope !== "All") {
        params.scope = paperScope;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await lmsAPI.getTestSeriesPapers(params);
      if (res.data?.success && Array.isArray(res.data.tests) && res.data.tests.length > 0) {
        setMockTests(res.data.tests);
      } else {
        const fallbacks = generateFallbackMockTests(currentExam.name, currentSubject.name, selectedPaper);
        setMockTests(fallbacks);
      }
    } catch (err) {
      console.warn("Using fallback test papers:", err?.message || err);
      const fallbacks = generateFallbackMockTests(currentExam.name, currentSubject.name, selectedPaper);
      setMockTests(fallbacks);
    } finally {
      setLoadingTests(false);
    }
  }, [currentExam?.name, currentSubject?.name, selectedPaper, paperFormat, paperScope, searchQuery]);

  useEffect(() => {
    fetchMockTests();
  }, [fetchMockTests]);

  // Event handlers for card selection
  const handleExamChange = (examName) => {
    const exam = examData.find((item) => item.name === examName) || examData[0];
    const firstSub = exam?.subjects?.[0];
    const firstPaper = firstSub?.papers?.[0];

    setSelectedExam(examName);
    setSelectedSubject(firstSub ? firstSub.name : "");
    setSelectedPaper(firstPaper ? firstPaper.name : "");
    setSearchQuery("");
  };

  const handleSubjectChange = (subjectName) => {
    const sub = subjects.find((item) => item.name === subjectName);
    const firstPaper = sub?.papers?.[0];

    setSelectedSubject(subjectName);
    setSelectedPaper(firstPaper ? firstPaper.name : "");
  };

  const testSeriesActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => {
          fetchStructure();
          fetchMockTests();
        }}
      >
        <RotateCw size={13} />
        <span>Refresh Data</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={testSeriesActions}>
      <div style={{ maxWidth: "1360px", margin: "0 auto", padding: "0 0 80px 0" }}>
        {/* ================= LEVEL 1: SELECT TARGET EXAMINATION ================= */}
        <FilterSection
          title="1. Select Target Examination"
          description="Click any exam below to isolate and view only its dedicated test papers."
          badge={`${examData.length} Target Exams`}
        >
          {loadingStructure && examData.length === 0 ? (
            <div style={{ padding: "20px", color: "#64748b", fontSize: "13px" }}>Loading examination catalog...</div>
          ) : (
            examData.map((exam) => (
              <FilterCard
                key={exam.name}
                title={exam.name}
                count={exam.count}
                subtitle={exam.description}
                upcoming={exam.upcoming}
                active={selectedExam.toLowerCase() === exam.name.toLowerCase()}
                onClick={() => handleExamChange(exam.name)}
              />
            ))
          )}
        </FilterSection>

        {/* ================= LEVEL 2: SELECT SUBJECT / PAPER ================= */}
        {subjects.length > 0 && (
          <FilterSection
            title="2. Select Subject / Paper"
            description={`Filter mock papers by specific subject syllabus for ${selectedExam}.`}
            badge={`${subjects.length} Subjects`}
          >
            {subjects.map((sub) => (
              <FilterCard
                key={sub.name}
                title={sub.name}
                count={sub.count}
                subtitle={`${sub.count} Papers`}
                active={selectedSubject.toLowerCase() === sub.name.toLowerCase()}
                onClick={() => handleSubjectChange(sub.name)}
              />
            ))}
          </FilterSection>
        )}

        {/* ================= LEVEL 3: SELECT PAPER CLASSIFICATION ================= */}
        {papers.length > 0 && (
          <FilterSection
            title="3. Select Paper Classification"
            description={`Filter mock papers by classification for ${selectedExam} • ${selectedSubject}.`}
            badge={`${papers.length} Classifications`}
          >
            {papers.map((paper) => (
              <FilterCard
                key={paper.name}
                title={paper.name}
                count={paper.count}
                subtitle={`${paper.count} ${paper.count === 1 ? "Paper" : "Papers"}`}
                active={selectedPaper.toLowerCase() === paper.name.toLowerCase()}
                onClick={() => setSelectedPaper(paper.name)}
              />
            ))}
          </FilterSection>
        )}

        {/* ================= SEARCH & FORMAT FILTERS ================= */}
        <div
          style={{
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "20px",
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
          }}
        >
          {/* Keyword Search */}
          <div style={{ position: "relative", flex: "1 1 280px", minWidth: "220px" }}>
            <Search
              size={16}
              style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${selectedExam} mock tests by title, keyword, or year...`}
              style={{
                width: "100%",
                height: "42px",
                paddingLeft: "40px",
                paddingRight: "14px",
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                fontSize: "13px",
                color: "#0f172a",
                outline: "none",
              }}
            />
          </div>

          {/* Paper Format Filter */}
          <select
            value={paperFormat}
            onChange={(e) => setPaperFormat(e.target.value)}
            style={{
              height: "42px",
              padding: "0 14px",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              fontSize: "13px",
              color: "#334155",
              outline: "none",
              cursor: "pointer",
            }}
          >
            <option value="all">All Formats (PYQ, MCQ, Sketching)</option>
            <option value="PYQ">Prev. Year Paper (PYQ)</option>
            <option value="MCQ">MCQ Test Series</option>
            <option value="Sketching">Sketching / Studio Test</option>
            <option value="Hybrid">Hybrid Mode</option>
          </select>

          {/* Scope Pills */}
          <div
            style={{
              display: "inline-flex",
              height: "42px",
              background: "#e2e8f0",
              borderRadius: "10px",
              padding: "3px",
              gap: "2px",
            }}
          >
            {["All", "Full", "Sectional"].map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setPaperScope(scope)}
                style={{
                  border: "none",
                  padding: "0 14px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  background: paperScope === scope ? "#ffffff" : "transparent",
                  color: paperScope === scope ? "#1e293b" : "#64748b",
                  boxShadow: paperScope === scope ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
                  transition: "all 0.15s ease",
                }}
              >
                {scope}
              </button>
            ))}
          </div>
        </div>

        {/* ================= MOCK TESTS RESULTS GRID ================= */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#0f172a" }}>
              Available Mock Tests ({mockTests.length})
            </h3>
            <span style={{ fontSize: "12px", color: "#64748b" }}>
              Filtered: {selectedExam} › {selectedSubject || "All"} › {selectedPaper || "All"}
            </span>
          </div>

          {loadingTests ? (
            <div style={{ textAlign: "center", padding: "60px 20px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  border: "3px solid #2563eb",
                  borderTopColor: "transparent",
                  borderRadius: "50%",
                  margin: "0 auto 12px",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>Loading mock test papers...</p>
            </div>
          ) : mockTests.length === 0 ? (
            <div
              style={{
                background: "#ffffff",
                border: "1px dashed #cbd5e1",
                borderRadius: "16px",
                padding: "60px 20px",
                textAlign: "center",
              }}
            >
              <FileText size={40} style={{ color: "#94a3b8", margin: "0 auto 12px" }} />
              <h4 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: 700, color: "#1e293b" }}>
                No Test Papers Found
              </h4>
              <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>
                No mock tests match the selected filters for {selectedExam}. Try selecting another classification.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                gap: "16px",
              }}
            >
              {mockTests.map((test) => (
                <div
                  key={test.id}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "16px",
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    transition: "all 0.2s ease",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "#93c5fd";
                    e.currentTarget.style.boxShadow = "0 6px 16px rgba(37, 99, 235, 0.08)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "#e2e8f0";
                    e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.02)";
                  }}
                >
                  <div>
                    {/* Header Badges */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                        }}
                      >
                        {test.paper_format || "MCQ"}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background: "#f8fafc",
                          color: "#475569",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        {test.paper_scope || "Full"}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background:
                            test.difficulty === "Easy"
                              ? "#ecfdf5"
                              : test.difficulty === "Hard"
                              ? "#fef2f2"
                              : "#fffbeb",
                          color:
                            test.difficulty === "Easy"
                              ? "#047857"
                              : test.difficulty === "Hard"
                              ? "#b91c1c"
                              : "#b45309",
                        }}
                      >
                        {test.difficulty || "Moderate"}
                      </span>
                      {test.year && (
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", marginLeft: "auto" }}>
                          {test.year}
                        </span>
                      )}
                    </div>

                    {/* Test Title */}
                    <h4
                      style={{
                        margin: "0 0 8px 0",
                        fontSize: "15px",
                        fontWeight: 700,
                        color: "#0f172a",
                        lineHeight: 1.35,
                      }}
                    >
                      {test.title}
                    </h4>

                    {/* Description */}
                    {test.description && (
                      <p
                        style={{
                          margin: "0 0 14px 0",
                          fontSize: "12px",
                          color: "#64748b",
                          lineHeight: 1.45,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {test.description}
                      </p>
                    )}

                    {/* Metadata Specs Row */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        fontSize: "12px",
                        color: "#475569",
                        marginBottom: "16px",
                        padding: "8px 12px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Clock size={13} style={{ color: "#64748b" }} /> {test.duration_minutes || 60} mins
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <BookOpen size={13} style={{ color: "#64748b" }} /> {test.total_questions || 30} Qs
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Award size={13} style={{ color: "#64748b" }} /> {test.total_marks || 100} Marks
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                    <a
                      href={test.test_url || `/test-series/attempt/${test.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        height: "38px",
                        borderRadius: "9px",
                        background: "#2563eb",
                        color: "#ffffff",
                        fontSize: "13px",
                        fontWeight: 700,
                        textDecoration: "none",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#1d4ed8")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#2563eb")}
                    >
                      Take Test <ChevronRight size={14} />
                    </a>

                    {test.file_url && (
                      <a
                        href={test.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "38px",
                          height: "38px",
                          borderRadius: "9px",
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          color: "#475569",
                          textDecoration: "none",
                        }}
                        title="Download Paper PDF"
                      >
                        <Download size={15} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
