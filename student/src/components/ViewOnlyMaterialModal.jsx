import React, { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { X, ZoomIn, ZoomOut, Lock, Loader2, AlertCircle } from "lucide-react";
import { getBackendOrigin } from "../services/api";
import { useAuth } from "../context/AuthContext";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const resolveMaterialUrl = (rawUrl) => {
  if (!rawUrl) return "";
  const trimmed = String(rawUrl).trim();
  const origin = getBackendOrigin();
  if (trimmed.startsWith("/uploads/")) {
    return `${origin}${trimmed}`;
  }
  const localhostMatch = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.+)$/i);
  if (localhostMatch) {
    return `${origin}${localhostMatch[1]}`;
  }
  return trimmed;
};

const isImageFile = (url, fileType) => {
  const t = String(fileType || "").toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "image"].some((ext) => t.includes(ext))) {
    return true;
  }
  return /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(String(url || ""));
};

const ViewOnlyMaterialModal = ({ material, onClose }) => {
  const { user } = useAuth();
  const [scale, setScale] = useState(1.2);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const containerRef = useRef(null);
  const pdfDocRef = useRef(null);
  const renderTaskRef = useRef(null);

  const fileUrl = resolveMaterialUrl(material?.file_url);
  const isImage = isImageFile(fileUrl, material?.file_type);
  const watermarkText = user?.name || user?.email || "PAHAL Student • View Only";

  // Block save/print keyboard shortcuts while viewer is open
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "u"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onClose]);

  // Load PDF document
  useEffect(() => {
    if (!fileUrl || isImage) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    setNumPages(0);

    const loadingTask = pdfjsLib.getDocument({
      url: fileUrl,
      withCredentials: false,
    });

    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          pdf.destroy();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("View-only PDF load error:", err);
        setError("Could not load this document for viewing. Please try again later.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (pdfDocRef.current) {
        const doc = pdfDocRef.current;
        pdfDocRef.current = null;
        try {
          if (typeof doc.destroy === "function") {
            Promise.resolve(doc.destroy()).catch(() => {});
          }
        } catch {
          // ignore
        }
      } else {
        try {
          if (loadingTask && typeof loadingTask.destroy === "function") {
            Promise.resolve(loadingTask.destroy()).catch(() => {});
          }
        } catch {
          // ignore
        }
      }
    };
  }, [fileUrl, isImage]);

  // Render PDF pages onto <canvas> elements whenever numPages or scale changes
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const container = containerRef.current;
    if (!pdf || !container || numPages === 0 || isImage) return;

    let cancelled = false;
    container.innerHTML = "";

    const renderPages = async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (let pageNum = 1; pageNum <= numPages; pageNum += 1) {
        if (cancelled) return;
        const page = await pdf.getPage(pageNum);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const pageWrap = document.createElement("div");
        pageWrap.style.position = "relative";
        pageWrap.style.margin = "0 auto 18px auto";
        pageWrap.style.width = `${viewport.width}px`;
        pageWrap.style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.25)";
        pageWrap.style.background = "#ffffff";
        pageWrap.style.borderRadius = "4px";
        pageWrap.style.overflow = "hidden";

        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        canvas.style.display = "block";
        canvas.oncontextmenu = (ev) => ev.preventDefault();

        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        pageWrap.appendChild(canvas);

        // Subtle watermark overlay
        const wm = document.createElement("div");
        wm.textContent = watermarkText;
        wm.style.position = "absolute";
        wm.style.inset = "0";
        wm.style.display = "flex";
        wm.style.alignItems = "center";
        wm.style.justifyContent = "center";
        wm.style.pointerEvents = "none";
        wm.style.userSelect = "none";
        wm.style.fontSize = "22px";
        wm.style.fontWeight = "700";
        wm.style.color = "rgba(15, 23, 42, 0.07)";
        wm.style.transform = "rotate(-28deg)";
        wm.style.letterSpacing = "1px";
        pageWrap.appendChild(wm);

        container.appendChild(pageWrap);

        const renderTask = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        if (renderTaskRef.current === renderTask) {
          renderTaskRef.current = null;
        }
      }
    };

    renderPages().catch((err) => {
      if (!cancelled && err?.name !== "RenderingCancelledException") {
        console.error("PDF page render error:", err);
        setError("Failed to render PDF pages.");
      }
    });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [numPages, scale, isImage, watermarkText]);

  return (
    <div
      className="view-only-material-overlay"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(15, 23, 42, 0.88)",
        display: "flex",
        flexDirection: "column",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <style>{`
        @media print {
          .view-only-material-overlay { display: none !important; }
        }
      `}</style>

      {/* Top Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 20px",
          background: "#0f172a",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          color: "#f8fafc",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "11px",
              fontWeight: 700,
              background: "rgba(234, 88, 12, 0.2)",
              color: "#fb923c",
              padding: "3px 8px",
              borderRadius: "12px",
              border: "1px solid rgba(251, 146, 60, 0.35)",
              flexShrink: 0,
            }}
          >
            <Lock size={11} /> View Only
          </span>
          <h3
            style={{
              margin: 0,
              fontSize: "15px",
              fontWeight: 700,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {material?.title || "Study Material"}
          </h3>
          {numPages > 0 && (
            <span style={{ fontSize: "12px", color: "#94a3b8", flexShrink: 0 }}>
              ({numPages} {numPages === 1 ? "page" : "pages"})
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {!isImage && (
            <>
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(2))))}
                style={{
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#e2e8f0",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                }}
                title="Zoom Out"
              >
                <ZoomOut size={15} />
              </button>
              <span style={{ fontSize: "12px", fontWeight: 600, minWidth: "44px", textAlign: "center" }}>
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(2))))}
                style={{
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#e2e8f0",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                }}
                title="Zoom In"
              >
                <ZoomIn size={15} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            style={{
              background: "#dc2626",
              border: "none",
              color: "#ffffff",
              borderRadius: "6px",
              padding: "6px 12px",
              fontSize: "12.5px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              marginLeft: "6px",
            }}
          >
            <X size={15} /> Close
          </button>
        </div>
      </div>

      {/* Document Viewport */}
      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {loading && (
          <div style={{ color: "#e2e8f0", display: "flex", alignItems: "center", gap: "10px", marginTop: "60px" }}>
            <Loader2 size={22} className="spin" />
            <span>Loading study material...</span>
          </div>
        )}

        {error && (
          <div
            style={{
              background: "#fef2f2",
              color: "#b91c1c",
              padding: "14px 20px",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginTop: "40px",
              fontWeight: 600,
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && isImage && (
          <div style={{ position: "relative", maxWidth: "95%", background: "#fff", borderRadius: "6px", overflow: "hidden" }}>
            <img
              src={fileUrl}
              alt={material?.title || "Study Material"}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              style={{ maxWidth: "100%", maxHeight: "82vh", display: "block", pointerEvents: "none" }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
                fontSize: "20px",
                fontWeight: 700,
                color: "rgba(15, 23, 42, 0.1)",
                transform: "rotate(-25deg)",
              }}
            >
              {watermarkText}
            </div>
          </div>
        )}

        {!isImage && <div ref={containerRef} style={{ width: "100%" }} />}
      </div>
    </div>
  );
};

export default ViewOnlyMaterialModal;
