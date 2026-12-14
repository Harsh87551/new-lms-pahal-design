import fs from "fs";
import path from "path";
import { PDFDocument } from "pdf-lib";

const A4_PORTRAIT = [595.28, 841.89];
const A4_LANDSCAPE = [841.89, 595.28];
const PAGE_MARGIN = 24;
const MAX_SINGLE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB per file

const detectMagicType = (buffer) => {
  if (!buffer || buffer.length < 4) return null;
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return "pdf";
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  return null;
};

export const validateAnswerFileBuffer = (buffer, originalName = "", mimeType = "") => {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: `File "${originalName || "upload"}" is empty.` };
  }
  if (buffer.length > MAX_SINGLE_FILE_BYTES) {
    return { valid: false, error: `File "${originalName}" exceeds the 50 MB per-file limit.` };
  }
  const magic = detectMagicType(buffer);
  if (!magic) {
    const lowerMime = String(mimeType || "").toLowerCase();
    const lowerExt = String(originalName || "").split(".").pop()?.toLowerCase() || "";
    if (!["pdf", "png", "jpg", "jpeg"].includes(lowerExt) && !lowerMime.includes("pdf") && !lowerMime.includes("png") && !lowerMime.includes("jpeg")) {
      return { valid: false, error: `Unsupported file format for "${originalName}". Allowed: JPG, JPEG, PNG, PDF.` };
    }
    return { valid: false, error: `File "${originalName}" appears corrupted or is not a valid JPG, PNG, or PDF.` };
  }
  return { valid: true, kind: magic };
};

/**
 * Combine an ordered list of image/PDF files on disk into ONE consolidated PDF.
 * - Single PDF input is returned as-is without re-encoding.
 * - Single or multiple images (or mixed images + PDFs) are combined into one PDF,
 *   one image per page, preserving upload order, orientation, and aspect ratio.
 */
export const consolidateAnswerFilesToPdf = async (
  fileEntries,
  { uploadsDir, urlPrefix = "/uploads/student_answers", filePrefix = "answer", displayFileName = "Answer_Sheet.pdf" }
) => {
  if (!Array.isArray(fileEntries) || fileEntries.length === 0) {
    throw new Error("At least one valid file is required to generate the answer PDF.");
  }

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Validate all inputs first
  const loaded = [];
  for (const entry of fileEntries) {
    const absPath = entry.absPath || path.join(uploadsDir, path.basename(entry.url || ""));
    if (!absPath || !fs.existsSync(absPath)) {
      throw new Error(`Uploaded file "${entry.fileName || "file"}" could not be found on server.`);
    }
    const buffer = fs.readFileSync(absPath);
    const check = validateAnswerFileBuffer(buffer, entry.fileName, entry.fileType);
    if (!check.valid) {
      throw new Error(check.error);
    }
    loaded.push({
      buffer,
      kind: check.kind,
      url: entry.url,
      fileName: entry.fileName || path.basename(absPath),
    });
  }

  // Fast-path: single PDF uploaded directly -> keep original PDF without conversion
  if (loaded.length === 1 && loaded[0].kind === "pdf") {
    try {
      const pdfCheck = await PDFDocument.load(loaded[0].buffer);
      return {
        url: loaded[0].url,
        fileName: loaded[0].fileName,
        fileType: "application/pdf",
        pageCount: pdfCheck.getPageCount(),
        isConsolidated: false,
      };
    } catch (_) {
      throw new Error(`Uploaded PDF "${loaded[0].fileName}" is corrupted or encrypted.`);
    }
  }

  // Merge all images / PDFs into one consolidated PDF
  const outPdf = await PDFDocument.create();

  for (const item of loaded) {
    if (item.kind === "pdf") {
      try {
        const srcDoc = await PDFDocument.load(item.buffer);
        const copied = await outPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((p) => outPdf.addPage(p));
      } catch (err) {
        throw new Error(`Could not process PDF "${item.fileName}": ${err.message}`);
      }
    } else {
      let embeddedImg;
      try {
        embeddedImg = item.kind === "png" ? await outPdf.embedPng(item.buffer) : await outPdf.embedJpg(item.buffer);
      } catch (err) {
        throw new Error(`Could not embed image "${item.fileName}": ${err.message}`);
      }
      const { width: imgW, height: imgH } = embeddedImg.scale(1);
      const isLandscape = imgW > imgH * 1.05;
      const [pageW, pageH] = isLandscape ? A4_LANDSCAPE : A4_PORTRAIT;
      const page = outPdf.addPage([pageW, pageH]);

      const maxW = pageW - PAGE_MARGIN * 2;
      const maxH = pageH - PAGE_MARGIN * 2;
      const scale = Math.min(maxW / imgW, maxH / imgH, 1);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;

      page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });
    }
  }

  const outBytes = await outPdf.save();
  const outFileName = `${filePrefix}_consolidated_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.pdf`;
  const outPath = path.join(uploadsDir, outFileName);
  fs.writeFileSync(outPath, outBytes);

  return {
    url: `${urlPrefix}/${outFileName}`,
    fileName: displayFileName,
    fileType: "application/pdf",
    pageCount: outPdf.getPageCount(),
    isConsolidated: true,
  };
};

/**
 * Normalize a stored question answer (supporting both new question-level format
 * and historical legacy ans.subparts format without losing old records).
 */
export const normalizeStoredQuestionAnswer = (rawAns) => {
  if (!rawAns) return null;
  if (typeof rawAns === "string") {
    return rawAns.trim() ? { text: rawAns, fileUrl: null, fileName: null, fileType: null, note: "" } : null;
  }
  if (typeof rawAns !== "object") return null;

  const fileUrl = rawAns.fileUrl || rawAns.image || null;
  const fileName = rawAns.fileName || (fileUrl ? path.basename(String(fileUrl)) : null);
  const fileType = rawAns.fileType || (fileUrl && /\.pdf($|\?)/i.test(fileUrl) ? "application/pdf" : null);
  const note = String(rawAns.note || rawAns.text || "").trim();

  if (fileUrl || note) {
    return {
      fileUrl,
      fileName,
      fileType,
      note,
      text: rawAns.text || "",
      pageCount: rawAns.pageCount || null,
    };
  }

  // Legacy historical subparts fallback (read-only compatibility for old attempts)
  if (rawAns.subparts && typeof rawAns.subparts === "object") {
    const keys = Object.keys(rawAns.subparts).sort((a, b) => Number(a) - Number(b));
    const legacyFiles = [];
    const notes = [];
    for (const k of keys) {
      const sp = rawAns.subparts[k];
      if (!sp) continue;
      if (sp.fileData) {
        legacyFiles.push({
          label: `Part ${Number(k) + 1}`,
          url: sp.fileData,
          fileName: sp.fileName || `Part_${Number(k) + 1}`,
          fileType: sp.fileType || "",
        });
      }
      if (sp.note && String(sp.note).trim()) {
        notes.push(String(sp.note).trim());
      }
    }
    if (legacyFiles.length > 0 || notes.length > 0) {
      return {
        fileUrl: legacyFiles[0]?.url || null,
        fileName: legacyFiles[0]?.fileName || null,
        fileType: legacyFiles[0]?.fileType || null,
        note: notes.join("\n"),
        text: rawAns.text || "",
        legacyFiles: legacyFiles.length > 1 ? legacyFiles : undefined,
      };
    }
  }

  return null;
};
