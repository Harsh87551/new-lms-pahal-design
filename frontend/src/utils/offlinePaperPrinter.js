import { resolveRichMediaUrls } from "../services/api";
import pahalLogoUrl from "../assets/pahal-logo.jpg";

const getAbsoluteAssetUrl = (assetUrl) => {
  if (!assetUrl) return "";
  if (/^(data:|https?:\/\/)/i.test(assetUrl)) return assetUrl;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${assetUrl.startsWith("/") ? "" : "/"}${assetUrl}`;
  }
  return assetUrl;
};

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatDurationLabel = (minutes) => {
  const mins = Number(minutes || 0);
  if (!mins || Number.isNaN(mins)) return "3 HOURS";
  if (mins % 60 === 0) {
    const hrs = mins / 60;
    return `${hrs} ${hrs === 1 ? "HOUR" : "HOURS"}`;
  }
  return `${mins} MINS`;
};

const padQNum = (num) => {
  const n = Number(num);
  if (Number.isNaN(n)) return String(num);
  return n < 10 ? `0${n}` : String(n);
};

const buildPahalLogoHtml = (mini = false) => {
  const src = getAbsoluteAssetUrl(pahalLogoUrl);
  return mini
    ? `<img src="${src}" alt="PAHAL" style="height:34px;width:auto;display:block;object-fit:contain;" />`
    : `<img src="${src}" alt="PAHAL" style="height:110px;width:auto;display:block;margin:0 auto;object-fit:contain;" />`;
};

const buildRunningHeader = (testTitle) => `
  <div class="paper-running-header">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
      <tr>
        <td style="width:120px;vertical-align:middle;">${buildPahalLogoHtml(true)}</td>
        <td style="vertical-align:middle;padding-left:10px;font-size:9.5pt;font-weight:700;color:#1e1e1e;letter-spacing:0.3px;text-transform:uppercase;">
          ${escapeHtml(testTitle)}
        </td>
      </tr>
    </table>
    <div style="height:2px;background:#d96b1b;border-bottom:1.5px solid #d96b1b;margin-top:6px;"></div>
  </div>
`;

const buildRunningFooter = () => `
  <div class="paper-running-footer">
    Pahal Design - Practice Material &nbsp;|&nbsp; Offline Question Paper
  </div>
`;

const parseSubparts = (q) => {
  if (Array.isArray(q.subparts) && q.subparts.length > 0) return q.subparts;
  if (q.subparts_json) {
    try {
      const parsed = JSON.parse(q.subparts_json);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // ignore invalid JSON
    }
  }
  const count = Number(q.subparts_count || 1);
  if (count > 1) {
    return Array.from({ length: count }, (_, idx) => ({
      label: `Part (${String.fromCharCode(97 + idx)})`,
      type: "sketch",
    }));
  }
  return [];
};

const renderQuestionBody = (q, displayIndex) => {
  const qType = String(q.question_type || "MCQ").trim().toUpperCase();
  const marksVal = q.marks !== null && q.marks !== undefined && q.marks !== "" ? Number(q.marks) : null;
  const negVal = q.negative_marks !== null && q.negative_marks !== undefined && q.negative_marks !== "" ? Number(q.negative_marks) : 0;

  const marksBadge = marksVal !== null
    ? `[${marksVal} ${marksVal === 1 ? "mark" : "marks"}${negVal > 0 ? ` | -${negVal} negative` : ""}]`
    : "";

  const qHtml = resolveRichMediaUrls(q.question_text || "");

  let answerAreaHtml = "";
  if (qType === "MCQ" || qType === "MSQ") {
    const opts = [
      { key: "A", val: q.option_a },
      { key: "B", val: q.option_b },
      { key: "C", val: q.option_c },
      { key: "D", val: q.option_d },
      { key: "E", val: q.option_e },
    ].filter((o) => Boolean(o.val && String(o.val).trim()));

    if (opts.length > 0) {
      const allShort = opts.every((o) => {
        const plain = String(o.val).replace(/<[^>]+>/g, "").trim();
        return plain.length <= 24 && !/<img|<table/i.test(o.val);
      });
      if (allShort) {
        answerAreaHtml = `
          <table width="100%" cellpadding="4" cellspacing="0" border="0" style="margin-top:6px;border-collapse:collapse;">
            <tr>
              ${opts
                .map(
                  (o) =>
                    `<td style="vertical-align:top;font-size:10pt;color:#1e1e1e;padding:4px 8px 4px 0;"><strong>(${o.key})</strong> ${resolveRichMediaUrls(o.val)}</td>`
                )
                .join("")}
            </tr>
          </table>
        `;
      } else {
        const rows = [];
        for (let i = 0; i < opts.length; i += 2) {
          rows.push(opts.slice(i, i + 2));
        }
        answerAreaHtml = `
          <table width="100%" cellpadding="4" cellspacing="0" border="0" style="margin-top:6px;border-collapse:collapse;">
            ${rows
              .map(
                (pair) => `
                <tr>
                  ${pair
                    .map(
                      (o) =>
                        `<td width="50%" style="vertical-align:top;font-size:10pt;color:#1e1e1e;padding:4px 12px 4px 0;"><strong>(${o.key})</strong> ${resolveRichMediaUrls(o.val)}</td>`
                    )
                    .join("")}
                  ${pair.length === 1 ? '<td width="50%"></td>' : ""}
                </tr>
              `
              )
              .join("")}
          </table>
        `;
      }
    }
  } else if (qType === "TRUE_FALSE") {
    answerAreaHtml = `
      <table cellpadding="4" cellspacing="0" border="0" style="margin-top:6px;border-collapse:collapse;">
        <tr>
          <td style="font-size:10pt;color:#1e1e1e;padding-right:28px;"><strong>(A)</strong> True</td>
          <td style="font-size:10pt;color:#1e1e1e;"><strong>(B)</strong> False</td>
        </tr>
      </table>
    `;
  } else if (qType === "INTEGER" || qType === "ONE_WORD" || qType === "SHORT_ANSWER") {
    answerAreaHtml = `
      <div style="margin-top:10px;font-size:10pt;color:#374151;">
        <strong>Answer:</strong> ______________________________
      </div>
    `;
  } else if (qType === "CREATIVE" || qType === "LONG_DESCRIPTIVE") {
    const subparts = parseSubparts(q);
    if (subparts.length > 0) {
      const cols = subparts.length === 2 || subparts.length === 4 ? 2 : subparts.length === 3 ? 3 : 1;
      const rows = [];
      for (let i = 0; i < subparts.length; i += cols) {
        rows.push(subparts.slice(i, i + cols));
      }
      answerAreaHtml = `
        <table width="100%" cellpadding="0" cellspacing="8" border="0" style="margin-top:8px;border-collapse:separate;">
          ${rows
            .map(
              (rowItems) => `
              <tr>
                ${rowItems
                  .map((sp, idx) => {
                    const label = sp.label || sp.title || `Part (${String.fromCharCode(97 + idx)})`;
                    const isWriting =
                      String(sp.type || "").toLowerCase().includes("note") ||
                      String(sp.type || "").toLowerCase().includes("text") ||
                      String(sp.type || "").toLowerCase().includes("write");
                    return `
                      <td width="${Math.floor(100 / cols)}%" style="border:1px solid #1e1e1e;vertical-align:top;height:${isWriting ? "110px" : "190px"};background:#ffffff;">
                        <div style="background:#1e1e1e;color:#ffffff;font-size:8.5pt;font-weight:700;padding:4px 8px;display:inline-block;">
                          ${escapeHtml(label)}
                        </div>
                        ${
                          isWriting
                            ? '<div style="padding:12px 10px;"><div style="border-bottom:1px solid #d1d5db;height:18px;"></div><div style="border-bottom:1px solid #d1d5db;height:18px;"></div><div style="border-bottom:1px solid #d1d5db;height:18px;"></div></div>'
                            : ""
                        }
                      </td>
                    `;
                  })
                  .join("")}
              </tr>
            `
            )
            .join("")}
        </table>
      `;
    } else {
      answerAreaHtml = `
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;border-collapse:collapse;">
          <tr>
            <td style="border:1px solid #1e1e1e;vertical-align:top;height:210px;background:#ffffff;">
              <div style="background:#1e1e1e;color:#ffffff;font-size:8.5pt;font-weight:700;padding:4px 8px;display:inline-block;">
                Drawing / Response Space
              </div>
            </td>
          </tr>
        </table>
      `;
    }
  }

  return `
    <div class="question-block">
      <div class="question-title-row">
        <span class="question-num">Q.${padQNum(displayIndex)}</span>
        ${marksBadge ? `<span class="question-marks">${escapeHtml(marksBadge)}</span>` : ""}
      </div>
      <div class="question-stem">${qHtml}</div>
      ${answerAreaHtml}
    </div>
  `;
};

const buildOfflinePaperHtml = ({
  test = {},
  questions = [],
  sections = [],
  includeAnswerKey = false,
  isWord = false,
}) => {
  const activeQuestions = (questions || []).filter((q) => q.status !== "Inactive");
  if (activeQuestions.length === 0) {
    throw new Error("No active questions found to generate the offline question paper.");
  }

  const testTitle = String(test.test_name || test.title || "PAHAL MOCK TEST").toUpperCase();
  const courseName = String(test.course_name || "PAHAL DESIGN").toUpperCase();
  const durationLabel = formatDurationLabel(test.duration_minutes);

  const computedTotalMarks = activeQuestions.reduce((acc, q) => {
    const m = Number(q.marks);
    return acc + (Number.isNaN(m) ? 0 : m);
  }, 0);
  const totalMarks = Number(test.total_marks) > 0 ? Number(test.total_marks) : computedTotalMarks || activeQuestions.length * 4;

  const hasCreative = activeQuestions.some((q) => String(q.question_type || "").toUpperCase() === "CREATIVE");
  const hasObjective = activeQuestions.some((q) => String(q.question_type || "").toUpperCase() !== "CREATIVE");
  const formatLabel = hasCreative && hasObjective ? "OBJECTIVE + CREATIVE" : hasCreative ? "DRAWING + WRITING" : "OBJECTIVE (MCQ / MSQ / NAT)";

  const hasNegative = activeQuestions.some((q) => Number(q.negative_marks || 0) > 0);
  const negativeLabel = hasNegative ? "AS PER SECTION" : "NONE";

  // Group questions by section
  const secMap = new Map();
  (sections || []).forEach((s) => secMap.set(String(s.id), s));

  const groupedSections = [];
  const sectionOrderMap = new Map();
  activeQuestions.forEach((q) => {
    const secIdKey = String(q.section_id || "default");
    if (!sectionOrderMap.has(secIdKey)) {
      const secObj = secMap.get(secIdKey);
      const group = {
        id: secIdKey,
        name: secObj?.section_name || q.section_name || "Section A",
        type: secObj?.section_type || "",
        marks_per_q: secObj?.marks_per_q,
        negative_marks_per_q: secObj?.negative_marks_per_q,
        questions: [],
      };
      sectionOrderMap.set(secIdKey, group);
      groupedSections.push(group);
    }
    sectionOrderMap.get(secIdKey).questions.push(q);
  });

  const coverageSummary = groupedSections
    .map((g) => `${g.name} (${g.questions.length} Qs)`)
    .join(", ");

  const usePerQuestionTable = activeQuestions.length <= 15;
  const markingTableHtml = usePerQuestionTable
    ? `
      <table class="marking-table" width="100%" cellpadding="6" cellspacing="0" border="0">
        <thead>
          <tr style="background:#1e1e1e;color:#ffffff;">
            <th style="width:70px;text-align:left;padding:8px 10px;">Q</th>
            <th style="text-align:left;padding:8px 10px;">Type</th>
            <th style="width:90px;text-align:center;padding:8px 10px;">Negative</th>
            <th style="width:80px;text-align:center;padding:8px 10px;">Marks</th>
          </tr>
        </thead>
        <tbody>
          ${activeQuestions
            .map((q, idx) => {
              const qType = String(q.question_type || "MCQ").toUpperCase();
              const neg = Number(q.negative_marks || 0);
              const m = Number(q.marks || 0);
              return `
                <tr style="background:${idx % 2 === 1 ? "#f9fafb" : "#ffffff"};">
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;">Q.${padQNum(idx + 1)}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;">${escapeHtml(qType)}${q.section_name ? ` - ${escapeHtml(q.section_name)}` : ""}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${neg > 0 ? `-${neg}` : "0"}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${m}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `
    : `
      <table class="marking-table" width="100%" cellpadding="6" cellspacing="0" border="0">
        <thead>
          <tr style="background:#1e1e1e;color:#ffffff;">
            <th style="text-align:left;padding:8px 10px;">Section</th>
            <th style="width:110px;text-align:center;padding:8px 10px;">Questions</th>
            <th style="width:100px;text-align:center;padding:8px 10px;">Marks / Q</th>
            <th style="width:100px;text-align:center;padding:8px 10px;">Negative</th>
            <th style="width:100px;text-align:center;padding:8px 10px;">Total Marks</th>
          </tr>
        </thead>
        <tbody>
          ${groupedSections
            .map((g, idx) => {
              const secTotal = g.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
              const firstM = g.marks_per_q ?? g.questions[0]?.marks ?? "-";
              const firstNeg = g.negative_marks_per_q ?? g.questions[0]?.negative_marks ?? 0;
              return `
                <tr style="background:${idx % 2 === 1 ? "#f9fafb" : "#ffffff"};">
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;">${escapeHtml(g.name)}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${g.questions.length}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${escapeHtml(firstM)}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${Number(firstNeg) > 0 ? `-${firstNeg}` : "0"}</td>
                  <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${secTotal}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;

  const pageBreakHtml = isWord
    ? `<br clear="all" style="page-break-before:always;" />`
    : "";

  let runningQIndex = 0;
  let lastComprehensionId = null;
  const sectionsHtml = groupedSections
    .map((g) => {
      const secMarks = g.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
      const qBlocks = g.questions
        .map((q) => {
          runningQIndex += 1;
          let compHtml = "";
          if (q.comprehension_passage && q.comprehension_id !== lastComprehensionId) {
            lastComprehensionId = q.comprehension_id;
            compHtml = `
              <div class="comprehension-box">
                <div class="comprehension-title">${escapeHtml(q.comprehension_title || "Comprehension Passage")}</div>
                <div class="comprehension-body">${resolveRichMediaUrls(q.comprehension_passage)}</div>
              </div>
            `;
          }
          return compHtml + renderQuestionBody(q, runningQIndex);
        })
        .join("");

      return `
        ${pageBreakHtml}
        <div class="paper-page section-page">
          ${buildRunningHeader(testTitle)}
          <div class="section-heading-bar">
            <h2>${escapeHtml(g.name.toUpperCase())}</h2>
            <div class="section-orange-rule"></div>
            <div class="section-meta-line">${g.questions.length} questions &nbsp;|&nbsp; ${secMarks} marks</div>
          </div>
          ${qBlocks}
          ${buildRunningFooter()}
        </div>
      `;
    })
    .join("");

  const answerKeyHtml = includeAnswerKey
    ? `
      ${pageBreakHtml}
      <div class="paper-page">
        ${buildRunningHeader(testTitle)}
        <h2 style="color:#d96b1b;font-size:16px;margin:14px 0 10px 0;">Answer Key (Faculty Reference)</h2>
        <table class="marking-table" width="100%" cellpadding="6" cellspacing="0" border="0">
          <thead>
            <tr style="background:#1e1e1e;color:#ffffff;">
              <th style="width:70px;text-align:left;padding:8px 10px;">Q.No</th>
              <th style="width:110px;text-align:left;padding:8px 10px;">Type</th>
              <th style="text-align:left;padding:8px 10px;">Correct Answer</th>
              <th style="width:80px;text-align:center;padding:8px 10px;">Marks</th>
            </tr>
          </thead>
          <tbody>
            ${activeQuestions
              .map((q, idx) => {
                const ans = q.correct_answer || (q.answer_range_min !== null && q.answer_range_min !== "" ? `${q.answer_range_min} to ${q.answer_range_max}` : "-");
                return `
                  <tr style="background:${idx % 2 === 1 ? "#f9fafb" : "#ffffff"};">
                    <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;">Q.${padQNum(idx + 1)}</td>
                    <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;">${escapeHtml(q.question_type || "MCQ")}</td>
                    <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;"><strong>${escapeHtml(ans)}</strong></td>
                    <td style="padding:7px 10px;border-bottom:1px solid #d1d5db;text-align:center;">${escapeHtml(q.marks ?? "-")}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
        ${buildRunningFooter()}
      </div>
    `
    : "";

  const htmlTag = isWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`
    : `<html lang="en">`;

  const html = `<!DOCTYPE html>
${htmlTag}
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(testTitle)} - Offline Question Paper</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page {
      size: A4;
      margin: 12mm 14mm 14mm 14mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, "Segoe UI", sans-serif;
      color: #1e1e1e;
      background: #ffffff;
      font-size: 11pt;
      line-height: 1.45;
    }
    .paper-page {
      page-break-after: always;
      position: relative;
      padding-bottom: 20px;
    }
    .paper-page:last-child {
      page-break-after: auto;
    }
    .paper-running-header {
      margin-bottom: 14px;
    }
    .paper-running-footer {
      margin-top: 22px;
      padding-top: 8px;
      border-top: 1px solid #e5e7eb;
      text-align: right;
      font-size: 8.5pt;
      color: #4b5563;
    }
    .cover-center {
      text-align: center;
      margin-top: 22px;
    }
    .cover-title {
      font-size: 23pt;
      font-weight: 800;
      color: #1e1e1e;
      margin: 20px 0 6px 0;
      letter-spacing: 0.4px;
    }
    .cover-subtitle {
      font-size: 13.5pt;
      font-weight: 800;
      color: #d96b1b;
      margin: 0 0 8px 0;
    }
    .cover-desc {
      font-size: 10pt;
      color: #4b5563;
      margin-bottom: 18px;
    }
    .meta-cell {
      background: #f1f2f4;
      padding: 14px 10px;
      text-align: center;
      border: 2px solid #ffffff;
    }
    .meta-label {
      font-size: 8.5pt;
      color: #4b5563;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 5px;
    }
    .meta-value {
      font-size: 11pt;
      font-weight: 800;
      color: #1e1e1e;
    }
    .cover-note-italic {
      font-style: italic;
      font-size: 9.5pt;
      color: #374151;
      margin: 12px auto;
      max-width: 520px;
    }
    .cover-note-bold {
      font-weight: 700;
      font-size: 9.5pt;
      color: #1e1e1e;
      margin: 10px auto;
      max-width: 520px;
    }
    .cover-tagline {
      font-size: 9.5pt;
      font-weight: 800;
      color: #d96b1b;
      margin: 14px 0 22px 0;
      letter-spacing: 0.4px;
    }
    .coverage-box {
      border: 1px solid #d1d5db;
      padding: 12px 16px;
      text-align: left;
      font-size: 9.5pt;
      color: #1e1e1e;
      line-height: 1.5;
    }
    .coverage-box span.cov-label {
      color: #d96b1b;
      font-weight: 700;
    }
    .instructions-heading {
      font-size: 16pt;
      font-weight: 800;
      color: #1e1e1e;
      margin: 8px 0 14px 0;
    }
    .instructions-list {
      margin: 0 0 20px 18px;
      padding: 0;
      font-size: 10pt;
      color: #1e1e1e;
    }
    .instructions-list li {
      margin-bottom: 7px;
      line-height: 1.45;
    }
    .marking-heading {
      font-size: 12pt;
      font-weight: 800;
      color: #d96b1b;
      margin: 10px 0 10px 0;
    }
    .marking-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
    }
    .section-heading-bar {
      margin: 6px 0 14px 0;
    }
    .section-heading-bar h2 {
      font-size: 14.5pt;
      font-weight: 800;
      color: #1e1e1e;
      margin: 0 0 6px 0;
    }
    .section-orange-rule {
      height: 2px;
      background: #d96b1b;
      border-bottom: 1.5px solid #d96b1b;
      margin-bottom: 5px;
    }
    .section-meta-line {
      font-size: 9.5pt;
      color: #374151;
    }
    .comprehension-box {
      border: 1px solid #d1d5db;
      background: #f8fafc;
      padding: 10px 14px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .comprehension-title {
      font-weight: 800;
      font-size: 10pt;
      color: #d96b1b;
      margin-bottom: 4px;
    }
    .comprehension-body {
      font-size: 9.5pt;
      color: #1e1e1e;
      white-space: pre-wrap;
    }
    .question-block {
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 1px dashed #e5e7eb;
      break-inside: avoid;
    }
    .question-title-row {
      margin-bottom: 6px;
    }
    .question-num {
      font-size: 12pt;
      font-weight: 800;
      color: #d96b1b;
      margin-right: 8px;
    }
    .question-marks {
      font-size: 9.5pt;
      font-weight: 600;
      color: #4b5563;
    }
    .question-stem {
      font-size: 10.5pt;
      color: #1e1e1e;
      white-space: pre-wrap;
      margin-bottom: 8px;
    }
    .question-stem img,
    .comprehension-body img {
      max-width: 100%;
      max-height: 260px;
      height: auto;
      display: block;
      margin: 6px auto;
    }
  </style>
</head>
<body>
  <!-- PAGE 1: COVER PAGE -->
  <div class="paper-page">
    ${buildRunningHeader(testTitle)}
    <div class="cover-center">
      ${buildPahalLogoHtml(false)}
      <h1 class="cover-title">${escapeHtml(testTitle)}</h1>
      <div class="cover-subtitle">${escapeHtml(courseName)} &nbsp;|&nbsp; OFFLINE QUESTION PAPER</div>
      <div class="cover-desc">Pahal Design Practice &amp; Assessment Series - Pen &amp; Paper Examination</div>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:14px 0 20px 0;">
        <tr>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">TOTAL TIME</div>
            <div class="meta-value">${escapeHtml(durationLabel)}</div>
          </td>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">TOTAL MARKS</div>
            <div class="meta-value">${escapeHtml(totalMarks)}</div>
          </td>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">QUESTIONS</div>
            <div class="meta-value">${activeQuestions.length}</div>
          </td>
        </tr>
        <tr>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">MODE</div>
            <div class="meta-value">PEN &amp; PAPER</div>
          </td>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">NEGATIVE MARKING</div>
            <div class="meta-value">${escapeHtml(negativeLabel)}</div>
          </td>
          <td width="33.3%" class="meta-cell">
            <div class="meta-label">FORMAT</div>
            <div class="meta-value">${escapeHtml(formatLabel)}</div>
          </td>
        </tr>
      </table>

      <div class="cover-note-italic">
        Pattern note: Attempt all questions carefully within the allotted time. Follow section-wise marking and negative marking rules.
      </div>
      <div class="cover-note-bold">
        All questions in this paper are curated PAHAL practice questions for offline classroom / centre examination.
      </div>
      <div class="cover-tagline">
        FOR PAHAL DESIGN STUDENTS &nbsp;|&nbsp; PRACTICE &bull; ANALYSE &bull; IMPROVE
      </div>

      <div class="coverage-box">
        <span class="cov-label">Coverage map.</span> ${escapeHtml(coverageSummary)}
      </div>
    </div>
    ${buildRunningFooter()}
  </div>

  ${pageBreakHtml}

  <!-- PAGE 2: PAPER INSTRUCTIONS & MARKING STRUCTURE -->
  <div class="paper-page">
    ${buildRunningHeader(testTitle)}
    <div class="instructions-heading">Paper Instructions</div>
    <table width="100%" cellpadding="6" cellspacing="0" border="0" style="margin-bottom:18px;font-size:10.5pt;border-collapse:collapse;">
      <tr>
        <td width="50%" style="padding:6px 14px 6px 0;">Candidate Name: ___________________________</td>
        <td width="50%" style="padding:6px 0;">Roll No.: ___________________________</td>
      </tr>
      <tr>
        <td width="50%" style="padding:6px 14px 6px 0;">Centre: __________________________________</td>
        <td width="50%" style="padding:6px 0;">Date: _______________________________</td>
      </tr>
    </table>

    <ul class="instructions-list">
      <li>The total duration of this examination is <strong>${escapeHtml(durationLabel)}</strong> and total marks are <strong>${escapeHtml(totalMarks)}</strong>.</li>
      <li>Write your Candidate Name, Roll No., Centre, and Date clearly in the spaces provided above before starting.</li>
      <li>Read each question carefully. For MCQ/MSQ questions, mark your choice clearly; for NAT/Integer questions, write the exact numerical value.</li>
      ${hasCreative ? "<li>For Creative / Drawing questions, draw and write strictly inside the designated boxes provided below each question.</li>" : ""}
      <li>Calculators, mobile phones, smartwatches, and electronic gadgets are strictly prohibited in the examination hall.</li>
      <li>Manage your time across sections and review your answers before submitting the paper.</li>
    </ul>

    <div class="marking-heading">Marking Structure</div>
    ${markingTableHtml}
    ${buildRunningFooter()}
  </div>

  <!-- PAGES 3+: SECTIONS & QUESTIONS -->
  ${sectionsHtml}

  <!-- OPTIONAL ANSWER KEY -->
  ${answerKeyHtml}
</body>
</html>`;

  return { html, testTitle };
};

/**
 * Opens a PAHAL-branded offline printable Question Paper (PDF via browser print).
 */
export function openOfflineQuestionPaperPrint({
  test = {},
  questions = [],
  sections = [],
  includeAnswerKey = false,
}) {
  const { html } = buildOfflinePaperHtml({
    test,
    questions,
    sections,
    includeAnswerKey,
    isWord: false,
  });

  const printWin = window.open("", "_blank", "width=980,height=780");
  if (!printWin) {
    throw new Error("Pop-up blocked. Please allow pop-ups for this site to download the offline question paper.");
  }

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();

  const triggerPrint = () => {
    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 250);
  };

  const imgs = Array.from(printWin.document.images || []);
  if (imgs.length === 0) {
    triggerPrint();
    return;
  }

  let pending = imgs.length;
  let printed = false;
  const doneOne = () => {
    pending -= 1;
    if (pending <= 0 && !printed) {
      printed = true;
      triggerPrint();
    }
  };

  imgs.forEach((img) => {
    if (img.complete) {
      doneOne();
    } else {
      img.addEventListener("load", doneOne, { once: true });
      img.addEventListener("error", doneOne, { once: true });
    }
  });

  setTimeout(() => {
    if (!printed) {
      printed = true;
      triggerPrint();
    }
  }, 5000);
}

const inlineImagesAsDataUrls = async (html) => {
  const matches = [...String(html).matchAll(/<img\b[^>]*\bsrc=(["'])([^"']+)\1/gi)];
  const uniqueUrls = Array.from(
    new Set(matches.map((m) => m[2]).filter((u) => u && !u.startsWith("data:")))
  );
  if (uniqueUrls.length === 0) return html;

  const urlToDataUrl = new Map();
  await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (typeof dataUrl === "string") {
          urlToDataUrl.set(url, dataUrl);
        }
      } catch {
        // Keep original URL if fetch is blocked
      }
    })
  );

  let updated = html;
  urlToDataUrl.forEach((dataUrl, origUrl) => {
    updated = updated.split(origUrl).join(dataUrl);
  });
  return updated;
};

/**
 * Downloads the PAHAL-branded Offline Question Paper as an editable Word (.doc) file
 * with embedded images inlined so it works offline in MS Word / Google Docs / LibreOffice.
 */
export async function downloadOfflineQuestionPaperWord({
  test = {},
  questions = [],
  sections = [],
  includeAnswerKey = false,
}) {
  const { html, testTitle } = buildOfflinePaperHtml({
    test,
    questions,
    sections,
    includeAnswerKey,
    isWord: true,
  });

  const inlinedHtml = await inlineImagesAsDataUrls(html);
  const blob = new Blob(["\ufeff", inlinedHtml], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const safeSlug =
    testTitle
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_+|_+$/g, "") || "PAHAL_Question_Paper";

  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeSlug}_Offline_Paper.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
