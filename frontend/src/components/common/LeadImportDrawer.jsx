import React, { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { crmAPI } from "../../services/api";
import { showError, showSuccess, showWarning } from "../../utils/sweetalert";

/**
 * Shared Excel/CSV Lead Import Drawer matching the CRM reference design.
 * Supports downloading a sample Import.xlsx, setting a college for selected/imported leads,
 * and parsing .xlsx, .xls, and .csv files to bulk-insert into the backend.
 */
const LeadImportDrawer = ({
  isOpen,
  onClose,
  onSuccess,
  availableColleges = [],
  selectedIds = [],
  defaultUtmCampaign = "",
  defaultSource = "Imported",
  defaultRemarks = "Imported via CRM bulk import",
  title = "Import Lead",
  onImportApi,
  onSetCollegeApi,
}) => {
  const [importFile, setImportFile] = useState(null);
  const [importCollegeId, setImportCollegeId] = useState("");
  const [importCollegeSet, setImportCollegeSet] = useState("");
  const [importingLeads, setImportingLeads] = useState(false);
  const [settingCollege, setSettingCollege] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const parseExcelDateTime = (rawVal) => {
    const now = new Date();
    const fallbackRd = now.toISOString().slice(0, 10);
    const fallbackCreatedon = now.toISOString().slice(0, 19).replace("T", " ");
    if (!rawVal) return { rd: fallbackRd, createdon: fallbackCreatedon };

    let parsed = null;
    if (rawVal instanceof Date && !Number.isNaN(rawVal.getTime())) {
      parsed = rawVal;
    } else {
      const str = String(rawVal).trim();
      const dmyMatch = str.match(
        /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
      );
      if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]) - 1;
        const year = Number(dmyMatch[3]);
        let hours = dmyMatch[4] ? Number(dmyMatch[4]) : 0;
        const mins = dmyMatch[5] ? Number(dmyMatch[5]) : 0;
        const secs = dmyMatch[6] ? Number(dmyMatch[6]) : 0;
        const ampm = (dmyMatch[7] || "").toUpperCase();
        if (ampm === "PM" && hours < 12) hours += 12;
        if (ampm === "AM" && hours === 12) hours = 0;
        parsed = new Date(year, month, day, hours, mins, secs);
      } else {
        const dt = new Date(str);
        if (!Number.isNaN(dt.getTime())) parsed = dt;
      }
    }

    if (!parsed || Number.isNaN(parsed.getTime())) {
      return { rd: fallbackRd, createdon: fallbackCreatedon };
    }
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const dd = String(parsed.getDate()).padStart(2, "0");
    const hh = String(parsed.getHours()).padStart(2, "0");
    const mi = String(parsed.getMinutes()).padStart(2, "0");
    const ss = String(parsed.getSeconds()).padStart(2, "0");
    return { rd: `${yyyy}-${mm}-${dd}`, createdon: `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}` };
  };

  const handleDownloadSampleExcel = () => {
    const sampleRows = [
      ["Name*", "Email Id", "Contact", "State", "City", "Source", "Centre", "Date & Time"],
      [
        "Rahul Sharma",
        "rahul.sharma@example.com",
        "9876543210",
        "Uttar Pradesh",
        "Lucknow",
        defaultSource || "Website",
        "Lucknow",
        "01-12-2026 12:30 PM",
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sampleRows);
    ws["!cols"] = [
      { wch: 20 },
      { wch: 26 },
      { wch: 15 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 22 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Import");
    XLSX.writeFile(wb, "Import.xlsx");
  };

  const handleSetImportCollege = async () => {
    if (!importCollegeId) {
      showWarning("Please select a college first.");
      return;
    }
    const selectedCol = availableColleges.find((c) => String(c.id) === String(importCollegeId));
    const colLabel = selectedCol?.name || importCollegeId;

    setImportCollegeSet(String(importCollegeId));

    if (Array.isArray(selectedIds) && selectedIds.length > 0) {
      setSettingCollege(true);
      try {
        const res = onSetCollegeApi
          ? await onSetCollegeApi(selectedIds, String(importCollegeId))
          : await crmAPI.bulkLeads(selectedIds, "SetCollege", String(importCollegeId), {
              collegelist: String(importCollegeId),
            });
        if (res.data?.success) {
          showSuccess(
            `College "${colLabel}" assigned to ${selectedIds.length} selected lead(s) & ready for import.`
          );
          if (onSuccess) onSuccess();
        } else {
          showError(res.data?.message || "Failed to assign college.");
        }
      } catch (err) {
        showError(err.response?.data?.message || "Failed to assign college.");
      } finally {
        setSettingCollege(false);
      }
    } else {
      showSuccess(`College "${colLabel}" set for imported leads.`);
    }
  };

  const handleUploadImport = async () => {
    if (!importFile) {
      showWarning("Please select an Excel (.xlsx, .xls) or CSV file to upload.");
      return;
    }
    setImportingLeads(true);
    try {
      const buffer = await importFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        showError("The uploaded file has no sheets.");
        return;
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        showWarning("No rows found in the uploaded file.");
        return;
      }

      const normalizeKey = (k) => String(k || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const getCol = (row, aliases) => {
        for (const key of Object.keys(row)) {
          if (aliases.includes(normalizeKey(key))) {
            const val = row[key];
            if (val !== undefined && val !== null && String(val).trim() !== "") {
              return String(val).trim();
            }
          }
        }
        return "";
      };

      const parsedLeads = rawRows
        .map((row) => {
          const name = getCol(row, ["name", "registeredname", "studentname", "fullname"]);
          const email = getCol(row, ["emailid", "email", "registeredemail", "mail"]);
          const contact = getCol(row, ["contact", "mobile", "mobileno", "phone", "phoneno", "phonenumber"]);
          const state = getCol(row, ["state"]);
          const city = getCol(row, ["city"]);
          const source = getCol(row, ["source", "campaignsource", "utmsource"]);
          const centre = getCol(row, ["centre", "center", "branch"]);
          const rawDate = getCol(row, ["datetime", "date", "createdon", "rd"]);
          const remarks = getCol(row, ["remarks", "remark", "notes"]);

          if (!name && !contact && !email) return null;
          const { rd, createdon } = parseExcelDateTime(rawDate);
          return {
            name: name || "Imported Lead",
            email,
            contact,
            state,
            city,
            utm_source: source || defaultSource || "Imported",
            utm_campaign: defaultUtmCampaign || "",
            centre,
            remarks: remarks || defaultRemarks,
            rd,
            createdon,
          };
        })
        .filter(Boolean);

      if (parsedLeads.length === 0) {
        showWarning("No valid lead records found. Make sure Name*, Contact, or Email Id columns are filled.");
        return;
      }

      const res = onImportApi
        ? await onImportApi(parsedLeads, importCollegeSet || "")
        : await crmAPI.importLeads(parsedLeads, importCollegeSet || "");

      if (res.data?.success) {
        showSuccess(res.data.message || `Successfully imported ${parsedLeads.length} lead(s)!`);
        setImportFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        if (onClose) onClose();
        if (onSuccess) onSuccess();
      } else {
        showError(res.data?.message || "Failed to import leads.");
      }
    } catch (err) {
      console.error("Lead import error:", err);
      showError(err.response?.data?.message || err.message || "Failed to parse or upload the selected file.");
    } finally {
      setImportingLeads(false);
    }
  };

  return (
    <div className="lead-drawer-overlay" onClick={onClose}>
      <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "480px" }}>
        <div className="lead-drawer-header">
          <h3>{title}</h3>
          <button type="button" className="lead-drawer-close" onClick={onClose}>
            &times;
          </button>
        </div>
        <div className="lead-drawer-body" style={{ padding: "18px 20px" }}>
          {/* Excel Column Info & Sample Download */}
          <div style={{ textAlign: "center", marginBottom: "14px" }}>
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b", marginBottom: "4px" }}>
              Excel file column :{" "}
              <button
                type="button"
                onClick={handleDownloadSampleExcel}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#0284c7",
                  fontWeight: 600,
                  fontSize: "12.5px",
                  cursor: "pointer",
                  textDecoration: "none",
                }}
              >
                Download Sample
              </button>
            </div>
            <div style={{ fontSize: "11.5px", color: "#334155", lineHeight: 1.5 }}>
              Name* | Email Id | Contact | State | City | Source | Centre | Date &amp; Time
            </div>
          </div>

          {/* Select College + Set College Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: importCollegeSet ? "8px" : "20px",
            }}
          >
            <select
              value={importCollegeId}
              onChange={(e) => setImportCollegeId(e.target.value)}
              style={{
                flex: 1,
                height: "34px",
                border: "1px solid #cbd5e1",
                borderRadius: "4px",
                padding: "0 10px",
                fontSize: "12.5px",
                color: "#334155",
                background: "#ffffff",
                outline: "none",
              }}
            >
              <option value="">Select College</option>
              {availableColleges.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSetImportCollege}
              disabled={settingCollege}
              style={{
                height: "34px",
                padding: "0 14px",
                background: "#0d6efd",
                color: "#ffffff",
                border: "none",
                borderRadius: "4px",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: settingCollege ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {settingCollege ? "Setting..." : "Set College"}
            </button>
          </div>

          {importCollegeSet && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                color: "#1d4ed8",
                borderRadius: "4px",
                padding: "5px 10px",
                fontSize: "11.5px",
                fontWeight: 600,
                marginBottom: "16px",
              }}
            >
              <span>
                College Set:{" "}
                {availableColleges.find((c) => String(c.id) === String(importCollegeSet))?.name || importCollegeSet}
              </span>
              <button
                type="button"
                onClick={() => {
                  setImportCollegeSet("");
                  setImportCollegeId("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: "#1d4ed8",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: 700,
                  padding: "0 2px",
                }}
                title="Clear selected college"
              >
                &times;
              </button>
            </div>
          )}

          {/* Import.xlsx Upload Card */}
          <div
            style={{
              maxWidth: "330px",
              margin: "0 auto",
              background: "#f3f4f6",
              border: "1px solid #e5e7eb",
              borderRadius: "4px",
              padding: "26px 20px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: "16px",
                fontWeight: 700,
                fontStyle: "italic",
                color: "#111827",
                marginBottom: "18px",
              }}
            >
              Import.xlsx
            </div>

            <div style={{ marginBottom: "16px" }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setImportFile(file);
                }}
                style={{
                  fontSize: "12px",
                  color: "#334155",
                  maxWidth: "100%",
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleUploadImport}
              disabled={importingLeads}
              style={{
                padding: "5px 16px",
                fontSize: "12.5px",
                fontWeight: 500,
                color: "#1f2937",
                background: "#ffffff",
                border: "1px solid #9ca3af",
                borderRadius: "3px",
                cursor: importingLeads ? "not-allowed" : "pointer",
                opacity: importingLeads ? 0.7 : 1,
              }}
            >
              {importingLeads ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LeadImportDrawer;
