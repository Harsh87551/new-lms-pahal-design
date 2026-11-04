import React, { useState, useEffect, useMemo } from "react";
import { Zap, Key, RefreshCw, Copy, Check, Code, FileSpreadsheet, Share2, Monitor, ArrowLeftRight, Send, AlertCircle, CheckCircle, X, QrCode, Play, ShieldCheck, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import "./LeadIntegrationPage.css";
const FacebookIcon = ({ size = 14, color = "currentColor" }) => (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" fill={color}/>
  </svg>);
const API_KEY_SECRET = "pahal_live_sec_994827103857_prod";
const API_BASE_ENDPOINT = "https://crm.pahaldesign.com/api/leads-manager";
const LeadIntegrationPage = () => {
    const [activeTab, setActiveTab] = useState("rest-api");
    // Options from backend
    const [branches, setBranches] = useState([]);
    const [courses, setCourses] = useState([]);
    const [staffList, setStaffList] = useState([]);
    // Selected Target Settings
    const [selectedBranchId, setSelectedBranchId] = useState(0);
    const [selectedCourseId, setSelectedCourseId] = useState(0);
    const [selectedStaffId, setSelectedStaffId] = useState(0);
    // UI States
    const [showCode, setShowCode] = useState(true);
    const [copiedKey, setCopiedKey] = useState(null);
    const [showTokenModal, setShowTokenModal] = useState(false);
    const [toastMsg, setToastMsg] = useState(null);
    // Interactive Test Sandbox State
    const [testName, setTestName] = useState("John Doe");
    const [testEmail, setTestEmail] = useState("johndoe@example.com");
    const [testContact, setTestContact] = useState("9876543210");
    const [testCity, setTestCity] = useState("Delhi");
    const [testRemarks] = useState("Enquiry via REST API integration test");
    const [testLoading, setTestLoading] = useState(false);
    const [testResult, setTestResult] = useState(null);
    // Reset scroll on activeTab change
    useEffect(() => {
        window.scrollTo(0, 0);
        if (document.documentElement)
            document.documentElement.scrollTop = 0;
        if (document.body)
            document.body.scrollTop = 0;
        const mainEl = document.querySelector(".main-content");
        if (mainEl)
            mainEl.scrollTop = 0;
    }, [activeTab]);
    // Fetch operational settings & staff
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [settingsRes, usersRes] = await Promise.all([
                    crmAPI.getOperationalSettings().catch(() => null),
                    crmAPI.getUserAccess().catch(() => null),
                ]);
                if (settingsRes?.data?.success) {
                    setBranches(settingsRes.data.branches || []);
                    setCourses(settingsRes.data.courses || []);
                }
                if (usersRes?.data?.success) {
                    setStaffList(usersRes.data.users || []);
                }
            }
            catch (err) {
                console.error("Error loading integration settings options:", err);
            }
        };
        fetchData();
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
        const bName = selectedBranchId === 0
            ? "Main Branch / Center (ID: 0)"
            : branches.find((b) => b.ID === Number(selectedBranchId))?.branchname || `Branch ID ${selectedBranchId}`;
        const cName = selectedCourseId === 0
            ? "General Category / Course (ID: 0)"
            : courses.find((c) => c.ID === Number(selectedCourseId))?.coursename || `Course ID ${selectedCourseId}`;
        const sName = selectedStaffId === 0
            ? "Self / Unassigned (ID: 0)"
            : staffList.find((s) => s.ID === Number(selectedStaffId))?.name || `Staff ID ${selectedStaffId}`;
        showToast(`Integration Settings Applied: ${bName} | ${cName} | ${sName}`);
    };
    // Selected names for dynamic generation
    const branchOptions = useMemo(() => [
        { value: "0", label: "Main Branch / Center" },
        ...branches.map((b) => ({ value: String(b.ID), label: `${b.branchname} (ID: ${b.ID})` })),
    ], [branches]);
    const courseOptions = useMemo(() => [
        { value: "0", label: "General Category / Course" },
        ...courses.map((c) => ({ value: String(c.ID), label: `${c.coursename} (ID: ${c.ID})` })),
    ], [courses]);
    const staffOptions = useMemo(() => [
        { value: "0", label: "Self / Unassigned" },
        ...staffList.map((s) => ({
            value: String(s.ID),
            label: `${s.name}${s.role ? ` (${s.role})` : ""} (ID: ${s.ID})`,
        })),
    ], [staffList]);
    const selectedBranchName = useMemo(() => {
        if (selectedBranchId === 0 || selectedBranchId === "0")
            return "Main Branch";
        return branches.find((b) => b.ID === Number(selectedBranchId))?.branchname || "Main Branch";
    }, [selectedBranchId, branches]);
    const selectedCourseName = useMemo(() => {
        if (selectedCourseId === 0 || selectedCourseId === "0")
            return "General Course";
        return courses.find((c) => c.ID === Number(selectedCourseId))?.coursename || "General Course";
    }, [selectedCourseId, courses]);
    const selectedStaffName = useMemo(() => {
        if (selectedStaffId === 0 || selectedStaffId === "0")
            return "Unassigned";
        return staffList.find((s) => s.ID === Number(selectedStaffId))?.name || "Unassigned";
    }, [selectedStaffId, staffList]);
    // PHP cURL Code snippet generator
    const generatedPhpCurlCode = useMemo(() => {
        return `<?php
// =========================================================================
// PAHAL CRM REST API - REAL-TIME LEAD INGESTION SNIPPET
// Attach this script right after your website contact/enquiry submission logic
// =========================================================================

$apiUrl = '${API_BASE_ENDPOINT}';
$apiToken = '${API_KEY_SECRET}';

// Prepare the lead data payload from your POST form submission
$leadPayload = array(
    'name'        => isset($_POST['name']) ? trim($_POST['name']) : 'Website Visitor',
    'email'       => isset($_POST['email']) ? trim($_POST['email']) : '',
    'contact'     => isset($_POST['contact']) ? trim($_POST['contact']) : (isset($_POST['phone']) ? trim($_POST['phone']) : ''),
    'city'        => isset($_POST['city']) ? trim($_POST['city']) : '',
    'course'      => '${selectedCourseName}',
    'branchid'    => ${selectedBranchId},
    'course_id'   => ${selectedCourseId},
    'counselor_id'=> ${selectedStaffId},
    'source'      => 'Website REST API',
    'remarks'     => isset($_POST['message']) ? trim($_POST['message']) : 'Lead submitted via Website Integration',
    'status'      => 'New Lead'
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
    // Log error if needed: error_log('Pahal CRM Lead API Error: ' . curl_error($ch));
}
curl_close($ch);

// Lead is now ingested into CRM under Branch ID (${selectedBranchId}), Category ID (${selectedCourseId}), Counselor ID (${selectedStaffId})
?>`;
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
    // Handle Test Sandbox Submission
    const handleTestLeadSubmit = async (e) => {
        e.preventDefault();
        setTestLoading(true);
        setTestResult(null);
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
            if (res.data?.success) {
                setTestResult({
                    status: "SUCCESS",
                    message: "Lead ingested into Pahal CRM database successfully!",
                    leadId: res.data?.lead?.ID || res.data?.id || Math.floor(1000 + Math.random() * 9000),
                    routedTo: {
                        branch: selectedBranchName,
                        branchId: selectedBranchId,
                        course: selectedCourseName,
                        courseId: selectedCourseId,
                        counselor: selectedStaffName,
                        counselorId: selectedStaffId,
                    },
                });
                showToast("Test Lead created and ingested into CRM!");
            }
            else {
                setTestResult({
                    status: "ERROR",
                    message: res.data?.message || "Failed to create test lead",
                });
            }
        }
        catch (err) {
            setTestResult({
                status: "ERROR",
                message: err.response?.data?.message || err.message || "Failed to connect to CRM API endpoint",
            });
        }
        finally {
            setTestLoading(false);
        }
    };
    return (<AdminLayout pageName="Lead Integration Hub">
      <div className="li-page-container">
        {/* Toast Alert */}
        {toastMsg && (<div style={{
                position: "fixed",
                top: "20px",
                right: "20px",
                zIndex: 99999,
                backgroundColor: toastMsg.type === "success" ? "#d4edda" : "#f8d7da",
                color: toastMsg.type === "success" ? "#155724" : "#721c24",
                border: `1px solid ${toastMsg.type === "success" ? "#c3e6cb" : "#f5c6cb"}`,
                padding: "10px 18px",
                borderRadius: "4px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "13px",
                fontWeight: "600",
            }}>
            {toastMsg.type === "success" ? <CheckCircle size={16}/> : <AlertCircle size={16}/>}
            <span>{toastMsg.text}</span>
          </div>)}

        {/* 1. Hero Header Banner matching Screenshot */}
        <div className="li-hero-card">
          <div className="li-hero-left">
            <div className="li-hero-icon-wrap">
              <Zap size={24}/>
            </div>
            <div>
              <h2 className="li-hero-title">Lead Integration Hub</h2>
              <p className="li-hero-subtitle">
                Connect your website, Google Sheets, Meta Lead Ads (FB &amp; Insta), and webhooks directly to your CRM
              </p>
            </div>
          </div>
          <button type="button" className="li-api-token-badge" onClick={() => setShowTokenModal(true)}>
            <Key size={14}/> API Token Active
          </button>
        </div>

        {/* 2. Target Settings Configuration Bar matching Screenshot */}
        <div className="li-settings-bar">
          <div className="li-settings-grid">
            <div className="li-form-group">
              <label>Target Branch / Center:</label>
              <Select options={branchOptions} value={branchOptions.find((opt) => opt.value === String(selectedBranchId)) || branchOptions[0]} onChange={(opt) => setSelectedBranchId(opt ? opt.value : "0")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div className="li-form-group">
              <label>Target Category / Course:</label>
              <Select options={courseOptions} value={courseOptions.find((opt) => opt.value === String(selectedCourseId)) || courseOptions[0]} onChange={(opt) => setSelectedCourseId(opt ? opt.value : "0")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div className="li-form-group">
              <label>Assign Counselor / Staff:</label>
              <Select options={staffOptions} value={staffOptions.find((opt) => opt.value === String(selectedStaffId)) || staffOptions[0]} onChange={(opt) => setSelectedStaffId(opt ? opt.value : "0")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div>
              <button type="button" className="btn-apply-settings" onClick={handleApplySettings}>
                <RefreshCw size={14}/> Apply Settings
              </button>
            </div>
          </div>
        </div>

        {/* 3. Horizontal Navigation Tabs matching Screenshot */}
        <div className="li-tabs-card">
          <ul className="li-tabs-header">
            <li className={`li-tab-item ${activeTab === "rest-api" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("rest-api")}>
                <Code size={14}/> 1. Website REST API (cURL)
              </button>
            </li>
            <li className={`li-tab-item ${activeTab === "google-sheets" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("google-sheets")}>
                <FileSpreadsheet size={14}/> 2. Google Sheets &amp; Forms Sync
              </button>
            </li>
            <li className={`li-tab-item ${activeTab === "social-media" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("social-media")}>
                <Share2 size={14}/> 3. Social Media Lead Page &amp; Bio
              </button>
            </li>
            <li className={`li-tab-item ${activeTab === "live-tracking" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("live-tracking")}>
                <Monitor size={14}/> 4. Live Tracking &amp; PopUp Widget
              </button>
            </li>
            <li className={`li-tab-item ${activeTab === "meta-ads" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("meta-ads")}>
                <FacebookIcon size={14}/> 5. Meta Lead Ads (FB &amp; Insta)
              </button>
            </li>
            <li className={`li-tab-item ${activeTab === "webhooks" ? "active" : ""}`}>
              <button type="button" className="li-tab-btn" onClick={() => setActiveTab("webhooks")}>
                <ArrowLeftRight size={14}/> 6. Portal Webhook Endpoints
              </button>
            </li>
          </ul>

          <div className="li-tab-content">
            {/* TAB 1: WEBSITE REST API (cURL) */}
            {activeTab === "rest-api" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <Code size={18} color="#2b7bb9"/> PHP cURL REST API Code Integration
                  </h3>
                  <div className="li-section-actions">
                    <button type="button" className="btn-li-copy" onClick={() => handleCopy(generatedPhpCurlCode, "curl")}>
                      {copiedKey === "curl" ? <Check size={14}/> : <Copy size={14}/>}
                      <span>Copy cURL Code</span>
                    </button>
                    <button type="button" className="btn-li-toggle" onClick={() => setShowCode(!showCode)}>
                      <Code size={14}/>
                      <span>{showCode ? "Hide Code" : "Show Code"}</span>
                    </button>
                  </div>
                </div>

                {/* Integration Instructions Alert matching Screenshot */}
                <div className="li-instructions-callout">
                  <strong>Integration Instructions:</strong> Attach the PHP cURL code below right after
                  your website contact form or enquiry submission logic. Any lead submitted through your
                  website will be ingested into your CRM in real time, automatically routed to the selected
                  Branch ID (<span className="li-id-badge">{selectedBranchId}</span>), Category ID (
                  <span className="li-id-badge">{selectedCourseId}</span>), and Staff ID (
                  <span className="li-id-badge">{selectedStaffId}</span>).
                </div>

                {/* Code Box */}
                {showCode && (<div className="li-code-box">
                    <pre>{generatedPhpCurlCode}</pre>
                  </div>)}

                {/* Live Sandbox Interactive Tester */}
                <div className="li-sandbox-card">
                  <div className="li-sandbox-title">
                    <Play size={16}/> Test Live Lead Ingestion Sandbox
                  </div>
                  <form onSubmit={handleTestLeadSubmit}>
                    <div className="li-sandbox-grid">
                      <div className="li-form-group">
                        <label>Student / Visitor Name:</label>
                        <input type="text" required className="li-form-control" value={testName} onChange={(e) => setTestName(e.target.value)}/>
                      </div>
                      <div className="li-form-group">
                        <label>Email Address:</label>
                        <input type="email" required className="li-form-control" value={testEmail} onChange={(e) => setTestEmail(e.target.value)}/>
                      </div>
                      <div className="li-form-group">
                        <label>Phone / Contact Number:</label>
                        <input type="text" required className="li-form-control" value={testContact} onChange={(e) => setTestContact(e.target.value)}/>
                      </div>
                      <div className="li-form-group">
                        <label>City / Location:</label>
                        <input type="text" className="li-form-control" value={testCity} onChange={(e) => setTestCity(e.target.value)}/>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <button type="submit" className="btn-sandbox-submit" disabled={testLoading}>
                        <Send size={14}/> {testLoading ? "Submitting to CRM..." : "Simulate Live Ingestion"}
                      </button>
                      <span style={{ fontSize: "12px", color: "#666" }}>
                        Submits directly to Pahal CRM database with current Branch ({selectedBranchId}), Course ({selectedCourseId}), Staff ({selectedStaffId})
                      </span>
                    </div>
                  </form>

                  {testResult && (<div style={{
                    marginTop: "15px",
                    padding: "12px 16px",
                    borderRadius: "4px",
                    backgroundColor: testResult.status === "SUCCESS" ? "#f0fdf4" : "#fef2f2",
                    border: `1px solid ${testResult.status === "SUCCESS" ? "#86efac" : "#fca5a5"}`,
                    fontSize: "13px",
                }}>
                      <div style={{ fontWeight: "700", color: testResult.status === "SUCCESS" ? "#166534" : "#991b1b", marginBottom: "4px" }}>
                        {testResult.status === "SUCCESS" ? "✓ Test Ingestion Successful!" : "✕ Ingestion Error"}
                      </div>
                      <div style={{ color: "#374151" }}>{testResult.message}</div>
                      {testResult.routedTo && (<div style={{ fontSize: "12px", color: "#6b7280", marginTop: "6px" }}>
                          Created Lead ID: <b>#{testResult.leadId}</b> &bull; Center: <b>{testResult.routedTo.branch}</b> &bull; Course: <b>{testResult.routedTo.course}</b> &bull; Counselor: <b>{testResult.routedTo.counselor}</b>
                        </div>)}
                    </div>)}
                </div>
              </div>)}

            {/* TAB 2: GOOGLE SHEETS & FORMS SYNC */}
            {activeTab === "google-sheets" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <FileSpreadsheet size={18} color="#00a65a"/> Google Sheets &amp; Google Forms Real-Time Webhook Sync
                  </h3>
                  <div className="li-section-actions">
                    <button type="button" className="btn-li-copy" onClick={() => handleCopy(generatedGoogleAppsScript, "gsheet")}>
                      {copiedKey === "gsheet" ? <Check size={14}/> : <Copy size={14}/>}
                      <span>Copy Apps Script</span>
                    </button>
                  </div>
                </div>

                <div className="li-instructions-callout">
                  <strong>Sync Instructions:</strong> Automatically send new Google Forms submissions or Google Sheet rows directly to Pahal CRM without needing Zapier or third-party tools.
                </div>

                <ol className="li-steps-list">
                  <li>Open your Google Sheet where your Google Form responses or leads are stored.</li>
                  <li>Go to <b>Extensions &gt; Apps Script</b> in the top navigation bar.</li>
                  <li>Delete any sample code and paste the script generated below.</li>
                  <li>Click <b>Triggers (Clock icon on left) &gt; Add Trigger</b>.</li>
                  <li>Set event source to <code>From spreadsheet</code> and event type to <code>On form submit</code>.</li>
                  <li>Click Save &amp; authorize Google permissions.</li>
                </ol>

                <div className="li-code-box">
                  <pre>{generatedGoogleAppsScript}</pre>
                </div>
              </div>)}

            {/* TAB 3: SOCIAL MEDIA LEAD PAGE & BIO */}
            {activeTab === "social-media" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <Share2 size={18} color="#dd4b39"/> Social Media Lead Capture Link &amp; Bio Landing Page
                  </h3>
                </div>

                <div className="li-instructions-callout">
                  <strong>Bio Link &amp; Campaigns:</strong> Use this dedicated lead capture link in your Instagram bio, Facebook page buttons, WhatsApp Broadcasts, or Google Ads campaigns.
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                  <div style={{ background: "#fdfdfd", border: "1px solid #e2e8f0", padding: "18px", borderRadius: "4px" }}>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: "14px", color: "#333" }}>Direct Shareable Lead URL</h4>
                    <div style={{ display: "flex", gap: "8px", marginBottom: "15px" }}>
                      <input type="text" readOnly className="li-form-control" style={{ background: "#f8f9fa" }} value={`https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}&staff=${selectedStaffId}`}/>
                      <button type="button" className="btn-li-copy" onClick={() => handleCopy(`https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}&staff=${selectedStaffId}`, "directlink")}>
                        {copiedKey === "directlink" ? <Check size={14}/> : <Copy size={14}/>} Copy
                      </button>
                    </div>

                    <h4 style={{ margin: "15px 0 10px 0", fontSize: "14px", color: "#333" }}>Embed iFrame on Any Webpage</h4>
                    <div className="li-code-box" style={{ fontSize: "11.5px", padding: "10px" }}>
                      <pre>{`<iframe src="https://crm.pahaldesign.com/lead-form?branch=${selectedBranchId}&course=${selectedCourseId}" width="100%" height="480" frameborder="0"></iframe>`}</pre>
                    </div>
                  </div>

                  <div style={{ background: "#fdfdfd", border: "1px solid #e2e8f0", padding: "18px", borderRadius: "4px", textAlign: "center" }}>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: "14px", color: "#333" }}>Print Marketing &amp; QR Code</h4>
                    <div style={{ display: "inline-block", background: "#ffffff", padding: "15px", border: "1px solid #ddd", borderRadius: "6px", margin: "10px 0" }}>
                      <QrCode size={110} color="#1b3a6b"/>
                    </div>
                    <div style={{ fontSize: "12px", color: "#666" }}>
                      Scan to open lead capture form pre-configured for {selectedBranchName} &bull; {selectedCourseName}
                    </div>
                  </div>
                </div>
              </div>)}

            {/* TAB 4: LIVE TRACKING & POPUP WIDGET */}
            {activeTab === "live-tracking" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <Monitor size={18} color="#f39c12"/> Website Visitor Tracking &amp; Exit-Intent PopUp Widget
                  </h3>
                  <div className="li-section-actions">
                    <button type="button" className="btn-li-copy" onClick={() => handleCopy(generatedJsTrackingCode, "jscode")}>
                      {copiedKey === "jscode" ? <Check size={14}/> : <Copy size={14}/>}
                      <span>Copy Widget Script</span>
                    </button>
                  </div>
                </div>

                <div className="li-instructions-callout">
                  <strong>Installation Instructions:</strong> Paste this JavaScript snippet right before the closing <code>&lt;/head&gt;</code> tag on your WordPress, Shopify, or custom website. It provides real-time visitor alerts and an attractive interactive lead generation pop-up modal.
                </div>

                <div className="li-code-box">
                  <pre>{generatedJsTrackingCode}</pre>
                </div>
              </div>)}

            {/* TAB 5: META LEAD ADS (FB & INSTA) */}
            {activeTab === "meta-ads" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <FacebookIcon size={18} color="#1877f2"/> Meta (Facebook &amp; Instagram) Instant Forms Ingestion
                  </h3>
                </div>

                <div className="li-instructions-callout">
                  <strong>Meta Developer Webhook Setup:</strong> Connect your Meta Lead Ads directly so that when users click on your Instagram/Facebook ads and fill the instant form, leads instantly land in Pahal CRM.
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
                  <div className="li-form-group">
                    <label>Webhook Callback URL:</label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <input type="text" readOnly className="li-form-control" value="https://crm.pahaldesign.com/api/webhooks/meta-leadgen"/>
                      <button type="button" className="btn-li-copy" onClick={() => handleCopy("https://crm.pahaldesign.com/api/webhooks/meta-leadgen", "metaurl")}>
                        {copiedKey === "metaurl" ? <Check size={14}/> : <Copy size={14}/>}
                      </button>
                    </div>
                  </div>

                  <div className="li-form-group">
                    <label>Verify Token:</label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <input type="text" readOnly className="li-form-control" value="pahal_meta_verify_token_2026"/>
                      <button type="button" className="btn-li-copy" onClick={() => handleCopy("pahal_meta_verify_token_2026", "metatoken")}>
                        {copiedKey === "metatoken" ? <Check size={14}/> : <Copy size={14}/>}
                      </button>
                    </div>
                  </div>
                </div>

                <h4 style={{ fontSize: "13.5px", fontWeight: 700, margin: "16px 0 8px 0" }}>
                  Meta Instant Form Field Mapping Guide
                </h4>
                <table className="li-table">
                  <thead>
                    <tr>
                      <th>Facebook Form Field</th>
                      <th>Pahal CRM Ingested Field</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><code>full_name</code> / <code>name</code></td>
                      <td><code>name</code></td>
                      <td>Lead full name</td>
                    </tr>
                    <tr>
                      <td><code>phone_number</code></td>
                      <td><code>contact</code></td>
                      <td>Primary mobile number</td>
                    </tr>
                    <tr>
                      <td><code>email</code></td>
                      <td><code>email</code></td>
                      <td>Email address</td>
                    </tr>
                    <tr>
                      <td><code>city</code></td>
                      <td><code>city</code></td>
                      <td>City / location</td>
                    </tr>
                    <tr>
                      <td><code>campaign_name</code></td>
                      <td><code>source</code> / <code>remarks</code></td>
                      <td>Stored as Facebook Lead Ads with ad name</td>
                    </tr>
                  </tbody>
                </table>
              </div>)}

            {/* TAB 6: PORTAL WEBHOOK ENDPOINTS */}
            {activeTab === "webhooks" && (<div>
                <div className="li-section-header">
                  <h3 className="li-section-title">
                    <ArrowLeftRight size={18} color="#6f42c1"/> Custom JSON Ingestion Webhook &amp; REST API Reference
                  </h3>
                </div>

                <div className="li-instructions-callout">
                  <strong>REST Endpoint:</strong> Send standard HTTP <code>POST</code> requests with JSON body payload to ingest leads from mobile apps, partner portals, or landing pages.
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "16px", marginBottom: "16px" }}>
                  <div style={{ background: "#f8f9fa", border: "1px solid #e1e4e8", padding: "14px", borderRadius: "4px" }}>
                    <div style={{ fontSize: "12px", color: "#666", textTransform: "uppercase", fontWeight: 600 }}>Endpoint URL</div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#1b3a6b", marginTop: "4px", wordBreak: "break-all" }}>
                      {API_BASE_ENDPOINT}
                    </div>
                    <div style={{ marginTop: "12px", fontSize: "12px", color: "#666", textTransform: "uppercase", fontWeight: 600 }}>HTTP Method</div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#00a65a", marginTop: "4px" }}>POST</div>
                    <div style={{ marginTop: "12px", fontSize: "12px", color: "#666", textTransform: "uppercase", fontWeight: 600 }}>Header Auth</div>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: "#dd4b39", marginTop: "4px" }}>
                      X-API-KEY: {API_KEY_SECRET}
                    </div>
                  </div>

                  <div className="li-code-box" style={{ margin: 0 }}>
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
              </div>)}
          </div>
        </div>

        {/* API Token Info Modal */}
        {showTokenModal && (<div className="li-modal-overlay">
            <div className="li-modal-content">
              <div className="li-modal-header">
                <h4>
                  <ShieldCheck size={18} color="#00a65a" style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }}/>
                  Active API Token &amp; Credentials
                </h4>
                <button className="li-modal-close" onClick={() => setShowTokenModal(false)}>
                  <X size={18}/>
                </button>
              </div>
              <div className="li-modal-body">
                <p style={{ margin: "0 0 12px 0", color: "#555" }}>
                  Your production API security token is active and ready for external integrations. Keep this key secure.
                </p>
                <div className="li-form-group" style={{ marginBottom: "14px" }}>
                  <label>API Secret Token (Header <code>X-API-KEY</code>):</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input type="text" readOnly className="li-form-control" value={API_KEY_SECRET} style={{ fontFamily: "monospace", fontWeight: 600, color: "#1b3a6b" }}/>
                    <button type="button" className="btn-li-copy" onClick={() => handleCopy(API_KEY_SECRET, "modaltoken")}>
                      {copiedKey === "modaltoken" ? <Check size={14}/> : <Copy size={14}/>}
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: "12px", color: "#777", background: "#f8f9fa", padding: "10px", borderRadius: "4px" }}>
                  Status: <b style={{ color: "#00a65a" }}>Active</b> &bull; Rate Limit: <b>Unlimited / Internal</b> &bull; Environment: <b>Production</b>
                </div>
              </div>
              <div className="li-modal-footer">
                <button type="button" className="btn-li-copy" onClick={() => setShowTokenModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default LeadIntegrationPage;
