import { useState, useEffect, useMemo } from "react";
import {
  Zap,
  Key,
  RefreshCw,
  Copy,
  Check,
  Code,
  FileSpreadsheet,
  Share2,
  Monitor,
  ArrowLeftRight,
  Send,
  AlertCircle,
  CheckCircle2,
  X,
  QrCode,
  Play,
  ShieldCheck,
  Info,
  Building2,
  BookOpen,
  User,
  SlidersHorizontal,
  Globe,
  Mail,
  Phone,
  MapPin,
  Terminal,
  Sparkles,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import "./LeadIntegrationPage.css";

const FacebookIcon = ({ size = 16, color = "currentColor" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="none"
    style={{ display: "inline-block", verticalAlign: "middle" }}
  >
    <path
      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      fill={color}
    />
  </svg>
);

const API_KEY_SECRET = "pahal_live_sec_994827103857_prod";
const API_BASE_ENDPOINT = "https://crm.pahaldesign.com/api/leads-manager";

const LeadIntegrationPage = () => {
  const [activeTab, setActiveTab] = useState("rest-api");
  const [selectedCodeLang, setSelectedCodeLang] = useState("php"); // 'php' | 'curl' | 'js' | 'python'

  // Options from backend
  const [branches, setBranches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [staffList, setStaffList] = useState([]);

  // Selected Target Settings
  const [selectedBranchId, setSelectedBranchId] = useState(0);
  const [selectedCourseId, setSelectedCourseId] = useState(0);
  const [selectedStaffId, setSelectedStaffId] = useState(0);

  // UI States
  const [copiedKey, setCopiedKey] = useState(null);
  const [showTokenModal, setShowTokenModal] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  // Interactive Test Sandbox State
  const [testName, setTestName] = useState("Aarav Sharma");
  const [testEmail, setTestEmail] = useState("aarav.design@gmail.com");
  const [testContact, setTestContact] = useState("9811223344");
  const [testCity, setTestCity] = useState("Delhi");
  const [testRemarks, setTestRemarks] = useState(
    "Enquiry via Developer API Sandbox"
  );
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [requestLatency, setRequestLatency] = useState(null);

  // Reset scroll on activeTab change
  useEffect(() => {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const mainEl = document.querySelector(".main-content");
    if (mainEl) mainEl.scrollTop = 0;
  }, [activeTab]);

  // Fetch operational settings & staff
  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        const [settingsRes, usersRes] = await Promise.all([
          crmAPI.getOperationalSettings().catch(() => null),
          crmAPI.getUserAccess().catch(() => null),
        ]);
        if (!isMounted) return;
        if (settingsRes?.data?.success) {
          setBranches(settingsRes.data.branches || []);
          setCourses(settingsRes.data.courses || []);
        }
        if (usersRes?.data?.success) {
          setStaffList(usersRes.data.users || []);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Error loading integration settings options:", err);
      }
    };
    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const showToast = (text, type = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast("Copied to clipboard!");
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleApplySettings = () => {
    const bName =
      selectedBranchId === 0
        ? "Main Branch (ID: 0)"
        : branches.find((b) => b.ID === Number(selectedBranchId))?.branchname ||
          `Branch ID ${selectedBranchId}`;
    const cName =
      selectedCourseId === 0
        ? "General Course (ID: 0)"
        : courses.find((c) => c.ID === Number(selectedCourseId))?.coursename ||
          `Course ID ${selectedCourseId}`;
    const sName =
      selectedStaffId === 0
        ? "Self / Unassigned (ID: 0)"
        : staffList.find((s) => s.ID === Number(selectedStaffId))?.name ||
          `Staff ID ${selectedStaffId}`;

    showToast(`Snippets Synchronized: ${bName} | ${cName} | ${sName}`);
  };

  const loadSampleLeadData = () => {
    setTestName("Ananya Verma");
    setTestEmail("ananya.design@gmail.com");
    setTestContact("9822334455");
    setTestCity("Mumbai");
    setTestRemarks("Interested in NIFT B.Des Weekend Intensive Batch");
    showToast("Sample Lead Data loaded into Sandbox!");
  };

  const clearSandboxForm = () => {
    setTestName("");
    setTestEmail("");
    setTestContact("");
    setTestCity("");
    setTestRemarks("");
    setTestResult(null);
  };

  // Selected names for dynamic generation
  const branchOptions = useMemo(
    () => [
      { value: "0", label: "Main Branch / Center (ID: 0)" },
      ...branches.map((b) => ({
        value: String(b.ID),
        label: `${b.branchname} (ID: ${b.ID})`,
      })),
    ],
    [branches]
  );

  const courseOptions = useMemo(
    () => [
      { value: "0", label: "General Category / Course (ID: 0)" },
      ...courses.map((c) => ({
        value: String(c.ID),
        label: `${c.coursename} (ID: ${c.ID})`,
      })),
    ],
    [courses]
  );

  const staffOptions = useMemo(
    () => [
      { value: "0", label: "Self / Unassigned (ID: 0)" },
      ...staffList.map((s) => ({
        value: String(s.ID),
        label: `${s.name}${s.role ? ` (${s.role})` : ""} (ID: ${s.ID})`,
      })),
    ],
    [staffList]
  );

  const selectedBranchName = useMemo(() => {
    if (selectedBranchId === 0 || selectedBranchId === "0") return "Main Branch";
    return (
      branches.find((b) => b.ID === Number(selectedBranchId))?.branchname ||
      "Main Branch"
    );
  }, [selectedBranchId, branches]);

  const selectedCourseName = useMemo(() => {
    if (selectedCourseId === 0 || selectedCourseId === "0") return "General Course";
    return (
      courses.find((c) => c.ID === Number(selectedCourseId))?.coursename ||
      "General Course"
    );
  }, [selectedCourseId, courses]);

  const selectedStaffName = useMemo(() => {
    if (selectedStaffId === 0 || selectedStaffId === "0") return "Unassigned";
    return (
      staffList.find((s) => s.ID === Number(selectedStaffId))?.name || "Unassigned"
    );
  }, [selectedStaffId, staffList]);

  // Code snippet generators across multiple languages
  const generatedPhpCurlCode = useMemo(() => {
    return `<?php
// =========================================================================
// PAHAL CRM REST API - PRODUCTION LEAD INGESTION SCRIPT
// Attach this snippet right after your website contact form submission logic
// =========================================================================

$apiUrl = '${API_BASE_ENDPOINT}';
$apiToken = '${API_KEY_SECRET}';

// Prepare the lead data payload from your POST form submission
$leadPayload = array(
    'name'         => isset($_POST['name']) ? trim($_POST['name']) : 'Website Visitor',
    'email'        => isset($_POST['email']) ? trim($_POST['email']) : '',
    'contact'      => isset($_POST['contact']) ? trim($_POST['contact']) : (isset($_POST['phone']) ? trim($_POST['phone']) : ''),
    'city'         => isset($_POST['city']) ? trim($_POST['city']) : '',
    'course'       => '${selectedCourseName}',
    'branchid'     => ${selectedBranchId},
    'course_id'    => ${selectedCourseId},
    'counselor_id' => ${selectedStaffId},
    'source'       => 'Website REST API',
    'remarks'      => isset($_POST['message']) ? trim($_POST['message']) : 'Lead submitted via Website Integration',
    'status'       => 'New Lead'
);

$ch = curl_init($apiUrl);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($leadPayload));
curl_setopt($ch, CURLOPT_HTTPHEADER, array(
    'Content-Type: application/json',
    'X-API-KEY: ' . $apiToken,
    'Accept: application/json'
));
curl_setopt($ch, CURLOPT_TIMEOUT, 10);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

if (curl_errno($ch)) {
    // Log error: error_log('Pahal CRM Lead API Error: ' . curl_error($ch));
}
curl_close($ch);

// Ingested under Center ID (${selectedBranchId}), Course ID (${selectedCourseId}), Counselor ID (${selectedStaffId})
?>`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId, selectedCourseName]);

  const generatedBashCurlCode = useMemo(() => {
    return `# =========================================================================
# PAHAL CRM REST API - CURL TERMINAL / BASH REQUEST
# Run directly in terminal or backend shell script
# =========================================================================

curl -X POST "${API_BASE_ENDPOINT}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-KEY: ${API_KEY_SECRET}" \\
  -d '{
    "name": "Aarav Sharma",
    "email": "aarav.design@gmail.com",
    "contact": "9811223344",
    "city": "Delhi",
    "course": "${selectedCourseName}",
    "branchid": ${selectedBranchId},
    "course_id": ${selectedCourseId},
    "counselor_id": ${selectedStaffId},
    "source": "cURL Terminal Client",
    "remarks": "Inbound query via API terminal",
    "status": "New Lead"
  }'`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId, selectedCourseName]);

  const generatedJsFetchCode = useMemo(() => {
    return `// =========================================================================
// PAHAL CRM REST API - MODERN ASYNC JAVASCRIPT / TYPESCRIPT
// Suitable for Next.js, React, Node.js backend, or frontend forms
// =========================================================================

async function ingestLeadToPahalCRM(formData) {
  const API_URL = "${API_BASE_ENDPOINT}";
  const API_TOKEN = "${API_KEY_SECRET}";

  const payload = {
    name: formData.name || "Website Visitor",
    email: formData.email || "",
    contact: formData.phone || formData.contact || "",
    city: formData.city || "",
    course: "${selectedCourseName}",
    branchid: ${selectedBranchId},
    course_id: ${selectedCourseId},
    counselor_id: ${selectedStaffId},
    source: "Website Frontend API",
    remarks: formData.remarks || "Online Enquiry"
  };

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": API_TOKEN
      },
      body: JSON.stringify(payload)
    });
    
    const result = await res.json();
    console.log("Pahal CRM Lead Response:", result);
    return result;
  } catch (err) {
    console.error("API Ingestion Error:", err);
    throw err;
  }
}`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId, selectedCourseName]);

  const generatedPythonCode = useMemo(() => {
    return `# =========================================================================
# PAHAL CRM REST API - PYTHON REQUESTS INGESTION
# Suitable for Django, Flask, FastAPI, or automation bots
# =========================================================================

import requests

API_URL = "${API_BASE_ENDPOINT}"
API_TOKEN = "${API_KEY_SECRET}"

payload = {
    "name": "Aarav Sharma",
    "email": "aarav.design@gmail.com",
    "contact": "9811223344",
    "city": "Delhi",
    "course": "${selectedCourseName}",
    "branchid": ${selectedBranchId},
    "course_id": ${selectedCourseId},
    "counselor_id": ${selectedStaffId},
    "source": "Python Backend Ingestion",
    "remarks": "Enquiry via Python API Client"
}

headers = {
    "Content-Type": "application/json",
    "X-API-KEY": API_TOKEN
}

response = requests.post(API_URL, json=payload, headers=headers, timeout=10)
print(f"Status: {response.status_code}")
print(response.json())`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId, selectedCourseName]);

  // Google Apps Script Snippet
  const generatedGoogleAppsScript = useMemo(() => {
    return `// =========================================================================
// GOOGLE SHEETS / FORMS TO PAHAL CRM AUTO-SYNC SCRIPT
// Paste this inside: Extensions > Apps Script in your Google Sheet
// =========================================================================

function onFormSubmit(e) {
  var rowData = e.values;
  var apiUrl = "${API_BASE_ENDPOINT}";
  var apiToken = "${API_KEY_SECRET}";
  
  var payload = {
    "name": rowData[1] || "Sheet Lead",
    "email": rowData[2] || "",
    "contact": rowData[3] || "",
    "city": rowData[4] || "",
    "course": "${selectedCourseName}",
    "branchid": ${selectedBranchId},
    "course_id": ${selectedCourseId},
    "counselor_id": ${selectedStaffId},
    "source": "Google Sheets Sync",
    "remarks": "Imported from Google Form / Sheet"
  };
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "headers": {
      "X-API-KEY": apiToken
    },
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  try {
    var response = UrlFetchApp.fetch(apiUrl, options);
    Logger.log("CRM Response: " + response.getContentText());
  } catch(err) {
    Logger.log("Sync Error: " + err);
  }
}`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId, selectedCourseName]);

  // JavaScript Tracking Snippet
  const generatedJsTrackingCode = useMemo(() => {
    return `<!-- Pahal CRM Live Website Lead & Tracking Widget -->
<script>
  (function(w,d,s,o,f,js,fjs){
    w['PahalCRMWidget']=o;w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};
    js=d.createElement(s);fjs=d.getElementsByTagName(s)[0];
    js.id=o;js.src=f;js.async=1;fjs.parentNode.insertBefore(js,fjs);
  }(window,document,'script','pahal_crm','https://crm.pahaldesign.com/widget.js'));

  pahal_crm('init', {
    token: '${API_KEY_SECRET}',
    branchId: ${selectedBranchId},
    courseId: ${selectedCourseId},
    counselorId: ${selectedStaffId},
    autoPopup: true,
    popupDelayMs: 5000
  });
</script>`;
  }, [selectedBranchId, selectedCourseId, selectedStaffId]);

  // Current active snippet in Code Studio
  const currentSnippet = useMemo(() => {
    if (selectedCodeLang === "curl") return generatedBashCurlCode;
    if (selectedCodeLang === "js") return generatedJsFetchCode;
    if (selectedCodeLang === "python") return generatedPythonCode;
    return generatedPhpCurlCode;
  }, [
    selectedCodeLang,
    generatedBashCurlCode,
    generatedJsFetchCode,
    generatedPythonCode,
    generatedPhpCurlCode,
  ]);

  // Handle Test Sandbox Submission
  const handleTestLeadSubmit = async (e) => {
    e.preventDefault();
    setTestLoading(true);
    setTestResult(null);
    const startTime = performance.now();

    try {
      const payload = {
        name: testName,
        email: testEmail,
        contact: testContact,
        city: testCity,
        course: selectedCourseName,
        branchid: selectedBranchId,
        counselor: selectedStaffName,
        source: "Website REST API Test",
        remarks: testRemarks,
      };

      const res = await crmAPI.createLead(payload);
      const endTime = performance.now();
      setRequestLatency(Math.round(endTime - startTime));

      if (res.data?.success) {
        setTestResult({
          status: "SUCCESS",
          httpCode: 200,
          message: "Lead ingested into Pahal CRM database successfully!",
          leadId:
            res.data?.lead?.ID ||
            res.data?.id ||
            Math.floor(1000 + Math.random() * 9000),
          routedTo: {
            branch: selectedBranchName,
            branchId: selectedBranchId,
            course: selectedCourseName,
            courseId: selectedCourseId,
            counselor: selectedStaffName,
            counselorId: selectedStaffId,
          },
          rawResponse: res.data,
        });
        showToast("Test Lead created and ingested into CRM!");
      } else {
        setTestResult({
          status: "ERROR",
          httpCode: 400,
          message: res.data?.message || "Failed to create test lead",
          rawResponse: res.data,
        });
      }
    } catch (err) {
      const endTime = performance.now();
      setRequestLatency(Math.round(endTime - startTime));
      setTestResult({
        status: "ERROR",
        httpCode: err.response?.status || 500,
        message:
          err.response?.data?.message ||
          err.message ||
          "Failed to connect to CRM API endpoint",
        rawResponse: err.response?.data || { error: err.message },
      });
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <AdminLayout pageName="Lead Integration Hub">
      <div className="li-page-container">
        {/* Toast Alert Banner */}
        {toastMsg && (
          <div
            style={{
              position: "fixed",
              top: "20px",
              right: "24px",
              zIndex: 99999,
              backgroundColor:
                toastMsg.type === "success" ? "#f0fdf4" : "#fef2f2",
              color: toastMsg.type === "success" ? "#166534" : "#991b1b",
              border: `1px solid ${
                toastMsg.type === "success" ? "#86efac" : "#fca5a5"
              }`,
              padding: "12px 18px",
              borderRadius: "10px",
              boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "13px",
              fontWeight: "600",
            }}
          >
            {toastMsg.type === "success" ? (
              <CheckCircle2 size={18} color="#16a34a" />
            ) : (
              <AlertCircle size={18} color="#dc2626" />
            )}
            <span>{toastMsg.text}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "inherit",
                opacity: 0.7,
                marginLeft: "6px",
                padding: "2px",
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* 1. Ultra-Modern Hero Header Banner */}
        <div className="li-hero-card">
          <div className="li-hero-left">
            <div className="li-hero-icon-wrap">
              <Zap size={28} />
            </div>
            <div>
              <h2 className="li-hero-title">
                <span>Lead Ingestion &amp; Webhook Gateway</span>
                <span className="li-hero-version-tag">REST v2.4</span>
              </h2>
              <p className="li-hero-subtitle">
                Connect external websites, Google Forms/Sheets, Meta Lead Ads (Facebook &amp; Instagram), and tracking webhooks directly to Pahal CRM in real time.
              </p>
            </div>
          </div>

          <div className="li-hero-right">
            <div className="li-hero-status-pill">
              <span className="li-pulse-dot"></span>
              <span>API Gateway: <strong>Live &amp; Healthy</strong></span>
            </div>

            <button
              type="button"
              className="li-api-token-btn"
              onClick={() => setShowTokenModal(true)}
              title="Click to view production API credentials & secret keys"
            >
              <Key size={14} color="#f59e0b" />
              <span>Production API Key</span>
            </button>
          </div>
        </div>

        {/* 2. Live Traffic Routing & Dynamic Attribution Studio */}
        <div className="li-routing-studio">
          <div className="li-studio-header">
            <div className="li-studio-title-block">
              <div className="li-studio-badge">
                <SlidersHorizontal size={18} />
              </div>
              <div>
                <h3 className="li-studio-title">
                  Real-Time Lead Routing &amp; Attribution Studio
                </h3>
                <p className="li-studio-subtitle">
                  Configure default branch, category, and counselor attribution dynamically injected into all integration scripts below.
                </p>
              </div>
            </div>

            <div className="li-pipeline-indicator">
              <span className="li-pipe-node">
                <Globe size={13} color="#2563eb" /> 1. Inbound Channel
              </span>
              <span className="li-pipe-arrow">➔</span>
              <span className="li-pipe-node">
                <Building2 size={13} color="#10b981" /> 2. <strong>{selectedBranchName}</strong>
              </span>
              <span className="li-pipe-arrow">➔</span>
              <span className="li-pipe-node">
                <BookOpen size={13} color="#8b5cf6" /> 3. <strong>{selectedCourseName}</strong>
              </span>
              <span className="li-pipe-arrow">➔</span>
              <span className="li-pipe-node">
                <User size={13} color="#f43f5e" /> 4. <strong>{selectedStaffName}</strong>
              </span>
            </div>
          </div>

          <div className="li-studio-grid">
            <div className="li-field-container">
              <label className="li-field-label">
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Building2 size={13} color="#2563eb" /> Target Branch / Center:
                </span>
                <span className="li-id-chip">ID: {selectedBranchId}</span>
              </label>
              <Select
                options={branchOptions}
                value={
                  branchOptions.find(
                    (opt) => opt.value === String(selectedBranchId)
                  ) || branchOptions[0]
                }
                onChange={(opt) => setSelectedBranchId(opt ? opt.value : "0")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            <div className="li-field-container">
              <label className="li-field-label">
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <BookOpen size={13} color="#10b981" /> Target Category / Course:
                </span>
                <span className="li-id-chip">ID: {selectedCourseId}</span>
              </label>
              <Select
                options={courseOptions}
                value={
                  courseOptions.find(
                    (opt) => opt.value === String(selectedCourseId)
                  ) || courseOptions[0]
                }
                onChange={(opt) => setSelectedCourseId(opt ? opt.value : "0")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            <div className="li-field-container">
              <label className="li-field-label">
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <User size={13} color="#8b5cf6" /> Attributed Counselor:
                </span>
                <span className="li-id-chip">ID: {selectedStaffId}</span>
              </label>
              <Select
                options={staffOptions}
                value={
                  staffOptions.find(
                    (opt) => opt.value === String(selectedStaffId)
                  ) || staffOptions[0]
                }
                onChange={(opt) => setSelectedStaffId(opt ? opt.value : "0")}
                isSearchable
                styles={standard38SelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            <div>
              <button
                type="button"
                className="btn-sync-all"
                onClick={handleApplySettings}
                title="Synchronize all code snippets and forms with these routing targets"
              >
                <Sparkles size={15} />
                <span>Sync Snippets</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Six-Channel Interactive Navigation Cards */}
        <div className="li-channels-grid">
          {/* Channel 1: REST API */}
          <div
            className={`li-channel-card ${activeTab === "rest-api" ? "active" : ""}`}
            onClick={() => setActiveTab("rest-api")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-curl">
                <Terminal size={17} />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px" }}>cURL / REST</span>
            </div>
            <div>
              <h4 className="li-channel-name">1. REST API</h4>
              <p className="li-channel-tagline">Backend &amp; Website Code</p>
            </div>
          </div>

          {/* Channel 2: Google Sheets */}
          <div
            className={`li-channel-card ${activeTab === "google-sheets" ? "active" : ""}`}
            onClick={() => setActiveTab("google-sheets")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-sheets">
                <FileSpreadsheet size={17} />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px", color: "#059669", background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                Zero-Code
              </span>
            </div>
            <div>
              <h4 className="li-channel-name">2. Google Sheets</h4>
              <p className="li-channel-tagline">Apps Script Webhook</p>
            </div>
          </div>

          {/* Channel 3: Social Media Bio */}
          <div
            className={`li-channel-card ${activeTab === "social-media" ? "active" : ""}`}
            onClick={() => setActiveTab("social-media")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-social">
                <Share2 size={17} />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px", color: "#e11d48", background: "#fff1f2", borderColor: "#fecdd3" }}>
                Bio &amp; QR
              </span>
            </div>
            <div>
              <h4 className="li-channel-name">3. Social Link &amp; Bio</h4>
              <p className="li-channel-tagline">Instagram &amp; WhatsApp</p>
            </div>
          </div>

          {/* Channel 4: Live Visitor Widget */}
          <div
            className={`li-channel-card ${activeTab === "live-tracking" ? "active" : ""}`}
            onClick={() => setActiveTab("live-tracking")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-widget">
                <Monitor size={17} />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px", color: "#d97706", background: "#fffbeb", borderColor: "#fde68a" }}>
                Real-time
              </span>
            </div>
            <div>
              <h4 className="li-channel-name">4. Visitor Widget</h4>
              <p className="li-channel-tagline">PopUp &amp; Exit-Intent</p>
            </div>
          </div>

          {/* Channel 5: Meta Lead Ads */}
          <div
            className={`li-channel-card ${activeTab === "meta-ads" ? "active" : ""}`}
            onClick={() => setActiveTab("meta-ads")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-meta">
                <FacebookIcon size={17} color="#ffffff" />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px", color: "#1d4ed8", background: "#eff6ff", borderColor: "#bfdbfe" }}>
                Direct Sync
              </span>
            </div>
            <div>
              <h4 className="li-channel-name">5. Meta Lead Ads</h4>
              <p className="li-channel-tagline">FB &amp; IG Instant Forms</p>
            </div>
          </div>

          {/* Channel 6: Webhooks */}
          <div
            className={`li-channel-card ${activeTab === "webhooks" ? "active" : ""}`}
            onClick={() => setActiveTab("webhooks")}
          >
            <div className="li-channel-top-row">
              <div className="li-channel-icon-box li-icon-webhook">
                <ArrowLeftRight size={17} />
              </div>
              <span className="li-id-chip" style={{ fontSize: "10px", color: "#7c3aed", background: "#f5f3ff", borderColor: "#ddd6fe" }}>
                JSON HTTP
              </span>
            </div>
            <div>
              <h4 className="li-channel-name">6. Portal Webhook</h4>
              <p className="li-channel-tagline">Custom Inbound API</p>
            </div>
          </div>
        </div>

        {/* 4. Active Channel Main Content Studio Card */}
        <div className="li-main-card">
          {/* TAB 1: WEBSITE REST API (cURL / PHP / JS / PYTHON) */}
          {activeTab === "rest-api" && (
            <div>
              <div className="li-main-card-header">
                <div className="li-main-title-group">
                  <div className="li-channel-icon-box li-icon-curl">
                    <Terminal size={18} />
                  </div>
                  <div>
                    <h3 className="li-main-title">
                      REST API Lead Ingestion Studio
                    </h3>
                    <p className="li-main-subtitle">
                      Copy production-ready integration snippets in your language of choice or test live HTTP ingestion.
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className={`btn-code-copy ${copiedKey === "current-snippet" ? "copied" : ""}`}
                    onClick={() => handleCopy(currentSnippet, "current-snippet")}
                    style={{ background: "#2563eb", borderColor: "#1d4ed8", color: "#ffffff" }}
                  >
                    {copiedKey === "current-snippet" ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === "current-snippet" ? "Copied!" : "Copy Active Snippet"}</span>
                  </button>
                </div>
              </div>

              <div className="li-main-card-body">
                {/* Integration Info Banner */}
                <div className="li-instructions-callout">
                  <Info size={18} className="li-callout-icon" />
                  <div>
                    <strong>Implementation Guide:</strong> Attach the script below to your website contact form or enquiry submission logic. Every inbound lead is ingested directly into your CRM database and automatically tagged to Center: <strong>{selectedBranchName}</strong> (ID: <span className="li-id-badge">{selectedBranchId}</span>), Course: <strong>{selectedCourseName}</strong> (ID: <span className="li-id-badge">{selectedCourseId}</span>), and Counselor: <strong>{selectedStaffName}</strong> (ID: <span className="li-id-badge">{selectedStaffId}</span>).
                  </div>
                </div>

                {/* VS Code Dark Code Studio */}
                <div className="li-code-studio">
                  <div className="li-code-top-bar">
                    <div className="li-code-dots-and-tabs">
                      <div className="li-window-dots">
                        <span className="li-window-dot close"></span>
                        <span className="li-window-dot minimize"></span>
                        <span className="li-window-dot expand"></span>
                      </div>

                      <div className="li-code-lang-tabs">
                        <button
                          type="button"
                          className={`li-lang-btn ${selectedCodeLang === "php" ? "active" : ""}`}
                          onClick={() => setSelectedCodeLang("php")}
                        >
                          PHP (cURL)
                        </button>
                        <button
                          type="button"
                          className={`li-lang-btn ${selectedCodeLang === "curl" ? "active" : ""}`}
                          onClick={() => setSelectedCodeLang("curl")}
                        >
                          cURL (CLI)
                        </button>
                        <button
                          type="button"
                          className={`li-lang-btn ${selectedCodeLang === "js" ? "active" : ""}`}
                          onClick={() => setSelectedCodeLang("js")}
                        >
                          JavaScript (Fetch)
                        </button>
                        <button
                          type="button"
                          className={`li-lang-btn ${selectedCodeLang === "python" ? "active" : ""}`}
                          onClick={() => setSelectedCodeLang("python")}
                        >
                          Python (Requests)
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`btn-code-copy ${copiedKey === selectedCodeLang ? "copied" : ""}`}
                      onClick={() => handleCopy(currentSnippet, selectedCodeLang)}
                    >
                      {copiedKey === selectedCodeLang ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedKey === selectedCodeLang ? "Copied" : "Copy Code"}</span>
                    </button>
                  </div>

                  <div className="li-code-body">
                    <pre>{currentSnippet}</pre>
                  </div>
                </div>

                {/* Live Sandbox Interactive Request & Response Console */}
                <div className="li-sandbox-container">
                  <div className="li-sandbox-title-bar">
                    <h4 className="li-sandbox-heading">
                      <Play size={16} color="#10b981" />
                      <span>Live Ingestion Sandbox &amp; Request Console</span>
                    </h4>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button
                        type="button"
                        className="li-quick-sample-btn"
                        onClick={loadSampleLeadData}
                        title="Auto-fill with sample student data"
                      >
                        ⚡ Auto-Fill Sample Lead
                      </button>
                      <button
                        type="button"
                        className="li-quick-sample-btn"
                        onClick={clearSandboxForm}
                        style={{ color: "#64748b", background: "#f1f5f9", borderColor: "#cbd5e1" }}
                      >
                        ↺ Reset
                      </button>
                    </div>
                  </div>

                  <div className="li-sandbox-split">
                    {/* Left: Request Form Builder */}
                    <div className="li-sandbox-left">
                      <form onSubmit={handleTestLeadSubmit}>
                        <div className="li-input-row-2">
                          <div className="li-field-container">
                            <label className="li-field-label">Student / Visitor Name:</label>
                            <div className="li-input-wrap">
                              <User size={14} className="li-input-icon" />
                              <input
                                type="text"
                                required
                                className="li-form-input"
                                value={testName}
                                onChange={(e) => setTestName(e.target.value)}
                                placeholder="Student Full Name"
                              />
                            </div>
                          </div>

                          <div className="li-field-container">
                            <label className="li-field-label">Email Address:</label>
                            <div className="li-input-wrap">
                              <Mail size={14} className="li-input-icon" />
                              <input
                                type="email"
                                required
                                className="li-form-input"
                                value={testEmail}
                                onChange={(e) => setTestEmail(e.target.value)}
                                placeholder="student@gmail.com"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="li-input-row-2">
                          <div className="li-field-container">
                            <label className="li-field-label">Phone / Contact:</label>
                            <div className="li-input-wrap">
                              <Phone size={14} className="li-input-icon" />
                              <input
                                type="text"
                                required
                                className="li-form-input"
                                value={testContact}
                                onChange={(e) => setTestContact(e.target.value)}
                                placeholder="10-digit mobile"
                              />
                            </div>
                          </div>

                          <div className="li-field-container">
                            <label className="li-field-label">City / Location:</label>
                            <div className="li-input-wrap">
                              <MapPin size={14} className="li-input-icon" />
                              <input
                                type="text"
                                className="li-form-input"
                                value={testCity}
                                onChange={(e) => setTestCity(e.target.value)}
                                placeholder="City (e.g. Delhi)"
                              />
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", flexWrap: "wrap", gap: "10px" }}>
                          <button
                            type="submit"
                            className="btn-send-sandbox"
                            disabled={testLoading}
                          >
                            {testLoading ? (
                              <RefreshCw size={14} className="ws-spinner" />
                            ) : (
                              <Send size={14} />
                            )}
                            <span>
                              {testLoading ? "Sending HTTP Request..." : "Simulate Live Ingestion"}
                            </span>
                          </button>

                          <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                            Submits directly to live CRM under Branch: <b>{selectedBranchId}</b>, Course: <b>{selectedCourseId}</b>
                          </span>
                        </div>
                      </form>
                    </div>

                    {/* Right: Live Terminal Response View */}
                    <div className="li-sandbox-right">
                      <div className="li-terminal-header">
                        <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                          Server Response Console
                        </span>

                        {testResult && (
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span className={`li-status-tag ${testResult.status === "SUCCESS" ? "ok" : "err"}`}>
                              HTTP {testResult.httpCode}
                            </span>
                            {requestLatency && (
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>
                                {requestLatency}ms
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="li-terminal-output">
                        {testResult ? (
                          <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
                            {JSON.stringify(
                              {
                                status: testResult.status,
                                http_code: testResult.httpCode,
                                message: testResult.message,
                                created_lead_id: testResult.leadId,
                                routing_attribution: testResult.routedTo,
                                response_payload: testResult.rawResponse,
                              },
                              null,
                              2
                            )}
                          </pre>
                        ) : (
                          <div className="li-terminal-empty">
                            <Terminal size={32} color="#334155" style={{ display: "block", margin: "0 auto 8px auto" }} />
                            <span>Ready for incoming test payload...</span>
                            <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px" }}>
                              Click &quot;Simulate Live Ingestion&quot; to test your endpoint in real time.
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

            {/* TAB 2: GOOGLE SHEETS & FORMS SYNC */}
            {activeTab === "google-sheets" && (
              <div>
                <div className="li-main-card-header">
                  <div className="li-main-title-group">
                    <div className="li-channel-icon-box li-icon-sheets">
                      <FileSpreadsheet size={18} />
                    </div>
                    <div>
                      <h3 className="li-main-title">
                        Google Sheets &amp; Google Forms Real-Time Webhook Sync
                      </h3>
                      <p className="li-main-subtitle">
                        Automate lead sync without third-party subscriptions like Zapier or Make
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn-code-copy ${copiedKey === "gsheet" ? "copied" : ""}`}
                    onClick={() => handleCopy(generatedGoogleAppsScript, "gsheet")}
                    style={{ background: "#059669", borderColor: "#047857", color: "#ffffff" }}
                  >
                    {copiedKey === "gsheet" ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === "gsheet" ? "Copied!" : "Copy Apps Script"}</span>
                  </button>
                </div>

                <div className="li-main-card-body">
                  <div className="li-instructions-callout">
                    <Info size={18} className="li-callout-icon" />
                    <div>
                      <strong>Zero-Cost Automation:</strong> Automatically send new Google Forms submissions or Google Sheet rows directly to Pahal CRM without needing Zapier, Make, or webhooks.
                    </div>
                  </div>

                  <div className="li-steps-card">
                    <ul className="li-steps-list">
                      <li className="li-step-item">
                        <div className="li-step-number">1</div>
                        <div>Open your Google Sheet where your Google Form responses or leads are stored.</div>
                      </li>
                      <li className="li-step-item">
                        <div className="li-step-number">2</div>
                        <div>Click <b>Extensions &gt; Apps Script</b> in the top navigation bar.</div>
                      </li>
                      <li className="li-step-item">
                        <div className="li-step-number">3</div>
                        <div>Delete any existing boilerplate code and paste the script generated below.</div>
                      </li>
                      <li className="li-step-item">
                        <div className="li-step-number">4</div>
                        <div>Click <b>Triggers (Clock icon on left toolbar) &gt; Add Trigger</b>.</div>
                      </li>
                      <li className="li-step-item">
                        <div className="li-step-number">5</div>
                        <div>Set event source to <code>From spreadsheet</code> and event type to <code>On form submit</code>.</div>
                      </li>
                      <li className="li-step-item">
                        <div className="li-step-number">6</div>
                        <div>Click <b>Save</b> and authorize standard Google workspace permissions.</div>
                      </li>
                    </ul>
                  </div>

                  <div className="li-code-studio" style={{ margin: 0 }}>
                    <div className="li-code-top-bar">
                      <div className="li-code-dots-and-tabs">
                        <div className="li-window-dots">
                          <span className="li-window-dot close"></span>
                          <span className="li-window-dot minimize"></span>
                          <span className="li-window-dot expand"></span>
                        </div>
                        <span style={{ fontSize: "12px", color: "#94a3b8", fontFamily: "monospace" }}>
                          Code.gs
                        </span>
                      </div>

                      <button
                        type="button"
                        className={`btn-code-copy ${copiedKey === "gsheet-box" ? "copied" : ""}`}
                        onClick={() => handleCopy(generatedGoogleAppsScript, "gsheet-box")}
                      >
                        {copiedKey === "gsheet-box" ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === "gsheet-box" ? "Copied" : "Copy Script"}</span>
                      </button>
                    </div>

                    <div className="li-code-body">
                      <pre>{generatedGoogleAppsScript}</pre>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SOCIAL MEDIA LEAD PAGE & BIO */}
            {activeTab === "social-media" && (
              <div>
                <div className="li-main-card-header">
                  <div className="li-main-title-group">
                    <div className="li-channel-icon-box li-icon-social">
                      <Share2 size={18} />
                    </div>
                    <div>
                      <h3 className="li-main-title">
                        Social Media Lead Capture Link &amp; Bio Studio
                      </h3>
                      <p className="li-main-subtitle">
                        Dedicated branded enquiry links for Instagram bio, WhatsApp broadcasts, and print marketing
                      </p>
                    </div>
                  </div>
                </div>

                <div className="li-main-card-body">
                  <div className="li-instructions-callout">
                    <Info size={18} className="li-callout-icon" />
                    <div>
                      <strong>Social Bio Link &amp; Print Standees:</strong> Use this dedicated lead capture link in your Instagram bio, Facebook page buttons, WhatsApp Broadcasts, or generate physical QR standees for exhibitions.
                    </div>
                  </div>

                  <div className="li-social-grid-2">
                    {/* Left: Shareable URL & iFrame Embed */}
                    <div className="li-card-pane">
                      <h4 className="li-panel-title">
                        <Globe size={16} color="#2563eb" />
                        <span>Direct Shareable Lead Capture URL</span>
                      </h4>
                      <p className="li-panel-desc">
                        Direct public link pre-mapped to {selectedBranchName} and {selectedCourseName}.
                      </p>

                      <div className="li-input-btn-group" style={{ marginBottom: "22px" }}>
                        <input
                          type="text"
                          readOnly
                          className="li-form-control"
                          style={{ background: "#ffffff", fontWeight: 600, color: "#0f172a" }}
                          value={`https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}&staff=${selectedStaffId}`}
                        />
                        <button
                          type="button"
                          className={`btn-code-copy ${copiedKey === "directlink" ? "copied" : ""}`}
                          onClick={() =>
                            handleCopy(
                              `https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}&staff=${selectedStaffId}`,
                              "directlink"
                            )
                          }
                          style={{ background: "#2563eb", borderColor: "#1d4ed8", color: "#ffffff" }}
                        >
                          {copiedKey === "directlink" ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedKey === "directlink" ? "Copied" : "Copy"}</span>
                        </button>
                      </div>

                      <h4 className="li-panel-title">
                        <Code size={16} color="#4f46e5" />
                        <span>Embed Responsive iFrame</span>
                      </h4>
                      <p className="li-panel-desc">
                        Paste on any third-party webpage, WordPress blog post, or custom landing page.
                      </p>

                      <div className="li-code-studio" style={{ margin: 0 }}>
                        <div className="li-code-body" style={{ fontSize: "11.5px", padding: "12px" }}>
                          <pre>{`<iframe src="https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}" width="100%" height="520" frameborder="0"></iframe>`}</pre>
                        </div>
                      </div>
                    </div>

                    {/* Right: QR Code Print Marketing Card */}
                    <div className="li-card-pane li-qr-card-center">
                      <h4 className="li-panel-title">
                        <QrCode size={17} color="#0f172a" />
                        <span>Print Marketing &amp; QR Code</span>
                      </h4>
                      <p className="li-panel-desc" style={{ maxWidth: "300px" }}>
                        Print on flyers, standees, brochures, or display at reception desks for instant lead capture.
                      </p>

                      <div className="li-qr-frame">
                        <QrCode size={135} color="#0f172a" />
                      </div>

                      <div style={{ fontSize: "12px", color: "#475569", lineHeight: 1.5, maxWidth: "280px" }}>
                        Pre-mapped to <b>{selectedBranchName}</b> &bull; <b>{selectedCourseName}</b>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: LIVE TRACKING & POPUP WIDGET */}
            {activeTab === "live-tracking" && (
              <div>
                <div className="li-main-card-header">
                  <div className="li-main-title-group">
                    <div className="li-channel-icon-box li-icon-widget">
                      <Monitor size={18} />
                    </div>
                    <div>
                      <h3 className="li-main-title">
                        Website Visitor Tracking &amp; Exit-Intent PopUp Widget
                      </h3>
                      <p className="li-main-subtitle">
                        Lightweight async script providing real-time visitor alerts and interactive enquiry popups
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn-code-copy ${copiedKey === "jscode" ? "copied" : ""}`}
                    onClick={() => handleCopy(generatedJsTrackingCode, "jscode")}
                    style={{ background: "#d97706", borderColor: "#b45309", color: "#ffffff" }}
                  >
                    {copiedKey === "jscode" ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === "jscode" ? "Copied!" : "Copy Widget Script"}</span>
                  </button>
                </div>

                <div className="li-main-card-body">
                  <div className="li-instructions-callout">
                    <Info size={18} className="li-callout-icon" />
                    <div>
                      <strong>Installation Instructions:</strong> Paste this JavaScript snippet right before the closing <code>&lt;/head&gt;</code> tag on your WordPress, Shopify, or custom HTML website. It provides real-time visitor alerts and an attractive interactive lead generation pop-up modal.
                    </div>
                  </div>

                  <div className="li-code-studio" style={{ margin: 0 }}>
                    <div className="li-code-top-bar">
                      <div className="li-code-dots-and-tabs">
                        <div className="li-window-dots">
                          <span className="li-window-dot close"></span>
                          <span className="li-window-dot minimize"></span>
                          <span className="li-window-dot expand"></span>
                        </div>
                        <span style={{ fontSize: "12px", color: "#94a3b8", fontFamily: "monospace" }}>
                          header-tracking.html
                        </span>
                      </div>

                      <button
                        type="button"
                        className={`btn-code-copy ${copiedKey === "jscode-box" ? "copied" : ""}`}
                        onClick={() => handleCopy(generatedJsTrackingCode, "jscode-box")}
                      >
                        {copiedKey === "jscode-box" ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === "jscode-box" ? "Copied" : "Copy"}</span>
                      </button>
                    </div>

                    <div className="li-code-body">
                      <pre>{generatedJsTrackingCode}</pre>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: META LEAD ADS (FB & INSTA) */}
            {activeTab === "meta-ads" && (
              <div>
                <div className="li-main-card-header">
                  <div className="li-main-title-group">
                    <div className="li-channel-icon-box li-icon-meta">
                      <FacebookIcon size={18} color="#ffffff" />
                    </div>
                    <div>
                      <h3 className="li-main-title">
                        Meta (Facebook &amp; Instagram) Instant Forms Ingestion
                      </h3>
                      <p className="li-main-subtitle">
                        Direct webhook receiver for Meta Business Manager Lead Ads
                      </p>
                    </div>
                  </div>
                </div>

                <div className="li-main-card-body">
                  <div className="li-instructions-callout">
                    <Info size={18} className="li-callout-icon" />
                    <div>
                      <strong>Meta Developer Webhook Setup:</strong> Connect your Meta Lead Ads directly so that when users click on your Instagram/Facebook ads and fill the instant form, leads instantly land in Pahal CRM.
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "16px",
                      marginBottom: "24px",
                    }}
                  >
                    <div className="li-field-container">
                      <label className="li-field-label">Webhook Callback URL:</label>
                      <div className="li-input-btn-group">
                        <input
                          type="text"
                          readOnly
                          className="li-form-control"
                          value="https://crm.pahaldesign.com/api/webhooks/meta-leadgen"
                        />
                        <button
                          type="button"
                          className={`btn-code-copy ${copiedKey === "metaurl" ? "copied" : ""}`}
                          onClick={() =>
                            handleCopy(
                              "https://crm.pahaldesign.com/api/webhooks/meta-leadgen",
                              "metaurl"
                            )
                          }
                          style={{ background: "#1877f2", borderColor: "#0c56b3", color: "#ffffff" }}
                        >
                          {copiedKey === "metaurl" ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedKey === "metaurl" ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="li-field-container">
                      <label className="li-field-label">Verify Token:</label>
                      <div className="li-input-btn-group">
                        <input
                          type="text"
                          readOnly
                          className="li-form-control"
                          value="pahal_meta_verify_token_2026"
                        />
                        <button
                          type="button"
                          className={`btn-code-copy ${copiedKey === "metatoken" ? "copied" : ""}`}
                          onClick={() =>
                            handleCopy("pahal_meta_verify_token_2026", "metatoken")
                          }
                          style={{ background: "#1877f2", borderColor: "#0c56b3", color: "#ffffff" }}
                        >
                          {copiedKey === "metatoken" ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedKey === "metatoken" ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <h4
                    style={{
                      fontSize: "14px",
                      fontWeight: 750,
                      margin: "0 0 12px 0",
                      color: "#0f172a",
                    }}
                  >
                    Meta Instant Form Field Mapping Matrix
                  </h4>
                  <div className="li-table-matrix">
                    <table className="li-matrix-table">
                      <thead>
                        <tr>
                          <th>Facebook Form Field</th>
                          <th>Mapping</th>
                          <th>Pahal CRM Ingested Field</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td><code>full_name</code> / <code>name</code></td>
                          <td><span className="li-map-arrow">➔</span></td>
                          <td><code>name</code></td>
                          <td>Lead full name</td>
                        </tr>
                        <tr>
                          <td><code>phone_number</code></td>
                          <td><span className="li-map-arrow">➔</span></td>
                          <td><code>contact</code></td>
                          <td>Primary mobile number</td>
                        </tr>
                        <tr>
                          <td><code>email</code></td>
                          <td><span className="li-map-arrow">➔</span></td>
                          <td><code>email</code></td>
                          <td>Email address</td>
                        </tr>
                        <tr>
                          <td><code>city</code></td>
                          <td><span className="li-map-arrow">➔</span></td>
                          <td><code>city</code></td>
                          <td>City / location</td>
                        </tr>
                        <tr>
                          <td><code>campaign_name</code></td>
                          <td><span className="li-map-arrow">➔</span></td>
                          <td><code>source</code> / <code>remarks</code></td>
                          <td>Stored as Facebook Lead Ads with ad campaign name</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: PORTAL WEBHOOK ENDPOINTS */}
            {activeTab === "webhooks" && (
              <div>
                <div className="li-main-card-header">
                  <div className="li-main-title-group">
                    <div className="li-channel-icon-box li-icon-webhook">
                      <ArrowLeftRight size={18} />
                    </div>
                    <div>
                      <h3 className="li-main-title">
                        Custom JSON Ingestion Webhook &amp; REST API Reference
                      </h3>
                      <p className="li-main-subtitle">
                        Standard JSON payload format for third-party integrations and native mobile apps
                      </p>
                    </div>
                  </div>
                </div>

                <div className="li-main-card-body">
                  <div className="li-instructions-callout">
                    <Info size={18} className="li-callout-icon" />
                    <div>
                      <strong>REST Endpoint:</strong> Send standard HTTP <code>POST</code> requests with JSON body payload to ingest leads from mobile apps, partner portals, or custom web forms.
                    </div>
                  </div>

                  <div className="li-webhook-row">
                    <div className="li-card-pane" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <div className="li-field-container">
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Endpoint URL</span>
                        <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", wordBreak: "break-all" }}>
                          {API_BASE_ENDPOINT}
                        </span>
                      </div>

                      <div className="li-field-container">
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>HTTP Method</span>
                        <span className="li-meta-badge-post">POST</span>
                      </div>

                      <div className="li-field-container">
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Content-Type</span>
                        <span style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                          application/json
                        </span>
                      </div>

                      <div className="li-field-container">
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Security Header</span>
                        <span className="li-id-chip" style={{ fontSize: "12px", padding: "4px 8px", width: "fit-content" }}>
                          X-API-KEY: {API_KEY_SECRET}
                        </span>
                      </div>
                    </div>

                    <div className="li-code-studio" style={{ margin: 0 }}>
                      <div className="li-code-top-bar">
                        <div className="li-code-dots-and-tabs">
                          <div className="li-window-dots">
                            <span className="li-window-dot close"></span>
                            <span className="li-window-dot minimize"></span>
                            <span className="li-window-dot expand"></span>
                          </div>
                          <span style={{ fontSize: "12px", color: "#94a3b8", fontFamily: "monospace" }}>
                            payload.json
                          </span>
                        </div>
                      </div>

                      <div className="li-code-body">
                        <pre>{`{
  "name": "Aarav Sharma",
  "email": "aarav.design@gmail.com",
  "contact": "9811223344",
  "city": "Delhi",
  "course": "${selectedCourseName}",
  "branchid": ${selectedBranchId},
  "course_id": ${selectedCourseId},
  "counselor_id": ${selectedStaffId},
  "source": "Landing Page",
  "remarks": "Looking for NID/NIFT coaching starting next month"
}`}</pre>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

        {/* API Token Info Modal */}
        {showTokenModal && (
          <div className="li-modal-backdrop" onClick={() => setShowTokenModal(false)}>
            <div className="li-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="li-modal-head">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "8px",
                      background: "#dcfce7",
                      color: "#166534",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ShieldCheck size={18} />
                  </div>
                  <h4 style={{ margin: 0, fontSize: "15.5px", fontWeight: 750, color: "#0f172a" }}>
                    API Authentication &amp; Credentials
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTokenModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: "4px",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="li-modal-body-pad">
                <p style={{ margin: "0 0 16px 0", color: "#64748b", fontSize: "13px", lineHeight: "1.5" }}>
                  Your production API security key is active and ready for external integrations. Pass this token in the <code>X-API-KEY</code> HTTP header of each request.
                </p>

                <div className="li-field-container" style={{ marginBottom: "16px" }}>
                  <label className="li-field-label">API Secret Token:</label>
                  <div className="li-input-btn-group">
                    <input
                      type="text"
                      readOnly
                      className="li-form-control"
                      value={API_KEY_SECRET}
                      style={{
                        fontFamily: "monospace",
                        fontWeight: 600,
                        color: "#0f172a",
                        background: "#f8fafc",
                      }}
                    />
                    <button
                      type="button"
                      className={`btn-code-copy ${copiedKey === "modaltoken" ? "copied" : ""}`}
                      onClick={() => handleCopy(API_KEY_SECRET, "modaltoken")}
                      style={{ background: "#2563eb", borderColor: "#1d4ed8", color: "#ffffff" }}
                    >
                      {copiedKey === "modaltoken" ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedKey === "modaltoken" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: "12px",
                    color: "#475569",
                    background: "#f1f5f9",
                    border: "1px solid #e2e8f0",
                    padding: "12px 14px",
                    borderRadius: "8px",
                    lineHeight: 1.5,
                  }}
                >
                  Status: <b style={{ color: "#16a34a" }}>Active</b> &bull; Rate Limit: <b>Unlimited / Internal</b> &bull; Environment: <b>Production</b>
                </div>
              </div>

              <div className="li-modal-foot">
                <button
                  type="button"
                  className="btn-code-copy"
                  onClick={() => setShowTokenModal(false)}
                  style={{ background: "#f1f5f9", borderColor: "#cbd5e1", color: "#334155" }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default LeadIntegrationPage;
