import JSZip from "jszip";

const MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  tif: "image/tiff",
  tiff: "image/tiff",
};

const getLocalElements = (root, localName) => {
  if (!root) return [];
  const all = root.getElementsByTagName("*");
  const matched = [];
  for (let i = 0; i < all.length; i += 1) {
    if (all[i].localName === localName) matched.push(all[i]);
  }
  return matched;
};

const getFirstLocalElement = (root, localName) => {
  if (!root) return null;
  const all = root.getElementsByTagName("*");
  for (let i = 0; i < all.length; i += 1) {
    if (all[i].localName === localName) return all[i];
  }
  return null;
};

const parseXml = (xmlText) => {
  if (!xmlText) return null;
  return new DOMParser().parseFromString(xmlText, "text/xml");
};

const normalizeZipPath = (baseDir, target) => {
  if (!target) return "";
  const cleaned = target.replace(/\\/g, "/");
  if (cleaned.startsWith("/")) return cleaned.slice(1);
  const parts = (baseDir ? `${baseDir}/${cleaned}` : cleaned).split("/");
  const stack = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
};

const getRelsPathFor = (partPath) => {
  const idx = partPath.lastIndexOf("/");
  if (idx === -1) return `_rels/${partPath}.rels`;
  const dir = partPath.slice(0, idx);
  const file = partPath.slice(idx + 1);
  return `${dir}/_rels/${file}.rels`;
};

const getDirOf = (partPath) => {
  const idx = partPath.lastIndexOf("/");
  return idx === -1 ? "" : partPath.slice(0, idx);
};

const parseRelsMap = async (zip, partPath) => {
  const relsPath = getRelsPathFor(partPath);
  const relsFile = zip.file(relsPath);
  const map = new Map();
  if (!relsFile) return map;
  const doc = parseXml(await relsFile.async("string"));
  const baseDir = getDirOf(partPath);
  for (const rel of getLocalElements(doc, "Relationship")) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    const type = rel.getAttribute("Type") || "";
    if (id && target) {
      map.set(id, { target: normalizeZipPath(baseDir, target), type });
    }
  }
  return map;
};

const colLettersToIndex = (letters) => {
  let idx = 0;
  const upper = String(letters || "").toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
};

const parseCellRef = (ref) => {
  const m = String(ref || "").match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return null;
  return {
    col: colLettersToIndex(m[1]),
    row: Number(m[2]) - 1,
  };
};

const getAttrAnyNs = (el, localName) => {
  if (!el) return "";
  for (let i = 0; i < el.attributes.length; i += 1) {
    const attr = el.attributes[i];
    if (attr.localName === localName || attr.name === localName) {
      return attr.value;
    }
  }
  return "";
};

/**
 * Extracts embedded images from an .xlsx ArrayBuffer for the given sheet index (default 0).
 * Supports floating/anchored drawings, Google Sheets / Excel 365 richData in-cell images,
 * and WPS/Excel DISPIMG cellimages.
 *
 * @param {ArrayBuffer|Uint8Array} arrayBuffer
 * @param {number} sheetIndex
 * @returns {Promise<Map<number, Array<{ col: number, dataUrl: string, fileName: string }>>>}
 */
export async function extractXlsxImagesByRow(arrayBuffer, sheetIndex = 0) {
  const rowImages = new Map();
  let zip;
  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    // Not a ZIP (.csv / .xls) - no embedded OOXML images
    return rowImages;
  }

  const mediaCache = new Map();
  const readMediaAsDataUrl = async (mediaPath) => {
    if (!mediaPath) return null;
    if (mediaCache.has(mediaPath)) return mediaCache.get(mediaPath);
    const file = zip.file(mediaPath);
    if (!file) return null;
    const ext = mediaPath.split(".").pop()?.toLowerCase() || "png";
    const mime = MIME_BY_EXT[ext] || "image/png";
    const base64 = await file.async("base64");
    const dataUrl = `data:${mime};base64,${base64}`;
    const result = {
      dataUrl,
      fileName: mediaPath.split("/").pop() || `image.${ext}`,
    };
    mediaCache.set(mediaPath, result);
    return result;
  };

  const addImageAt = (row, col, mediaInfo) => {
    if (!mediaInfo || row < 0 || Number.isNaN(row)) return;
    if (!rowImages.has(row)) rowImages.set(row, []);
    rowImages.get(row).push({
      col: col >= 0 && !Number.isNaN(col) ? col : 0,
      dataUrl: mediaInfo.dataUrl,
      fileName: mediaInfo.fileName,
    });
  };

  // 1. Resolve target worksheet path
  let sheetPath = "xl/worksheets/sheet1.xml";
  const workbookFile = zip.file("xl/workbook.xml");
  if (workbookFile) {
    const wbDoc = parseXml(await workbookFile.async("string"));
    const wbRels = await parseRelsMap(zip, "xl/workbook.xml");
    const sheets = getLocalElements(wbDoc, "sheet");
    const targetSheet = sheets[sheetIndex] || sheets[0];
    if (targetSheet) {
      const rId = getAttrAnyNs(targetSheet, "id");
      const rel = wbRels.get(rId);
      if (rel?.target && zip.file(rel.target)) {
        sheetPath = rel.target;
      }
    }
  }

  const sheetRels = await parseRelsMap(zip, sheetPath);

  // 2. Floating / Anchored Drawings (xl/drawings/drawing*.xml)
  for (const rel of sheetRels.values()) {
    if (!rel.type.endsWith("/drawing") && !rel.target.includes("drawings/")) continue;
    const drawingFile = zip.file(rel.target);
    if (!drawingFile) continue;

    const drawingDoc = parseXml(await drawingFile.async("string"));
    const drawingRels = await parseRelsMap(zip, rel.target);

    const anchors = [
      ...getLocalElements(drawingDoc, "twoCellAnchor"),
      ...getLocalElements(drawingDoc, "oneCellAnchor"),
    ];

    for (const anchor of anchors) {
      const fromEl = getFirstLocalElement(anchor, "from");
      const rowEl = getFirstLocalElement(fromEl, "row");
      const colEl = getFirstLocalElement(fromEl, "col");
      const blipEl = getFirstLocalElement(anchor, "blip");
      if (!rowEl || !blipEl) continue;

      const row = Number(rowEl.textContent?.trim());
      const col = colEl ? Number(colEl.textContent?.trim()) : 0;
      const embedId = getAttrAnyNs(blipEl, "embed");
      const mediaRel = drawingRels.get(embedId);
      if (mediaRel?.target) {
        const media = await readMediaAsDataUrl(mediaRel.target);
        addImageAt(row, col, media);
      }
    }
  }

  // 3. In-Cell Images (richData vm="..." and DISPIMG)
  const sheetFile = zip.file(sheetPath);
  if (sheetFile) {
    const sheetDoc = parseXml(await sheetFile.async("string"));
    const cells = getLocalElements(sheetDoc, "c");

    // 3a. RichData (Google Sheets / Excel 365 "Image in cell")
    const richValueRelFile = zip.file("xl/richData/richValueRel.xml");
    const rdRichValueFile = zip.file("xl/richData/rdrichvalue.xml");
    if (richValueRelFile && rdRichValueFile) {
      const richRels = await parseRelsMap(zip, "xl/richData/richValueRel.xml");
      const richRelDoc = parseXml(await richValueRelFile.async("string"));
      const relItems = getLocalElements(richRelDoc, "rel").map((el) => getAttrAnyNs(el, "id"));

      // Determine which <v> inside <rv> holds LocalImageIdentifier (default 0)
      let imgValueIdx = 0;
      const structFile = zip.file("xl/richData/rdrichvaluestructure.xml");
      if (structFile) {
        const structDoc = parseXml(await structFile.async("string"));
        const sEl = getFirstLocalElement(structDoc, "s");
        const keys = getLocalElements(sEl, "k");
        const foundIdx = keys.findIndex((k) => k.getAttribute("n") === "LocalImageIdentifier");
        if (foundIdx >= 0) imgValueIdx = foundIdx;
      }

      const rdDoc = parseXml(await rdRichValueFile.async("string"));
      const rvElements = getLocalElements(rdDoc, "rv");

      // Map vm (1-based) -> rv index via xl/metadata.xml if present
      const vmToRvIdx = new Map();
      const metadataFile = zip.file("xl/metadata.xml");
      if (metadataFile) {
        const metaDoc = parseXml(await metadataFile.async("string"));
        const valueMeta = getFirstLocalElement(metaDoc, "valueMetadata");
        const bks = getLocalElements(valueMeta, "bk");
        bks.forEach((bk, idx) => {
          const rc = getFirstLocalElement(bk, "rc");
          if (rc) {
            const v = Number(rc.getAttribute("v"));
            if (!Number.isNaN(v)) vmToRvIdx.set(idx + 1, v);
          }
        });
      }

      for (const cell of cells) {
        const vmAttr = cell.getAttribute("vm");
        if (!vmAttr) continue;
        const coords = parseCellRef(cell.getAttribute("r"));
        if (!coords) continue;

        const vmNum = Number(vmAttr);
        const rvIdx = vmToRvIdx.has(vmNum) ? vmToRvIdx.get(vmNum) : vmNum - 1;
        const rvEl = rvElements[rvIdx];
        if (!rvEl) continue;

        const vEls = getLocalElements(rvEl, "v");
        const relIdxStr = vEls[imgValueIdx]?.textContent?.trim() ?? vEls[0]?.textContent?.trim();
        const relIdx = Number(relIdxStr);
        const rId = relItems[relIdx];
        const mediaRel = rId ? richRels.get(rId) : null;
        if (mediaRel?.target) {
          const media = await readMediaAsDataUrl(mediaRel.target);
          addImageAt(coords.row, coords.col, media);
        }
      }
    }

    // 3b. DISPIMG (xl/cellimages.xml)
    const cellImagesFile = zip.file("xl/cellimages.xml");
    if (cellImagesFile) {
      const ciDoc = parseXml(await cellImagesFile.async("string"));
      const ciRels = await parseRelsMap(zip, "xl/cellimages.xml");
      const idToMediaPath = new Map();

      for (const ci of getLocalElements(ciDoc, "cellImage")) {
        const cNvPr = getFirstLocalElement(ci, "cNvPr");
        const blip = getFirstLocalElement(ci, "blip");
        const imgId = cNvPr?.getAttribute("name");
        const embedId = getAttrAnyNs(blip, "embed");
        const mediaRel = embedId ? ciRels.get(embedId) : null;
        if (imgId && mediaRel?.target) {
          idToMediaPath.set(imgId, mediaRel.target);
        }
      }

      if (idToMediaPath.size > 0) {
        for (const cell of cells) {
          const fEl = getFirstLocalElement(cell, "f");
          const vEl = getFirstLocalElement(cell, "v");
          const text = fEl?.textContent || vEl?.textContent || "";
          const m = text.match(/DISPIMG\(\s*"([^"]+)"/i);
          if (!m) continue;
          const coords = parseCellRef(cell.getAttribute("r"));
          const mediaPath = idToMediaPath.get(m[1]);
          if (coords && mediaPath) {
            const media = await readMediaAsDataUrl(mediaPath);
            addImageAt(coords.row, coords.col, media);
          }
        }
      }
    }
  }

  return rowImages;
}
