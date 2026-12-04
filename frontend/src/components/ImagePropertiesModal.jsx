import React, { useState, useRef, useEffect } from "react";
import { X, Upload, Image as ImageIcon, Link as LinkIcon, Check, Loader2, AlertCircle } from "lucide-react";
import { lmsAPI, resolveUploadUrl } from "../services/api";

/**
 * ImagePropertiesModal
 * Faithfully reproduces the CKEditor "Image Properties" dialog with "Image Info" & "Upload" tabs.
 */
export const ImagePropertiesModal = ({ isOpen, onClose, onInsertImage }) => {
  const [activeTab, setActiveTab] = useState("upload"); // 'info' or 'upload'
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [aspectRatio, setAspectRatio] = useState(null);
  const [lockRatio, setLockRatio] = useState(true);
  const [alignment, setAlignment] = useState("none"); // 'none' | 'left' | 'center' | 'right'

  // File Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef(null);

  // Reset or initialize state when opening
  useEffect(() => {
    if (isOpen) {
      setActiveTab("upload");
      setImageUrl("");
      setAltText("");
      setWidth("");
      setHeight("");
      setAspectRatio(null);
      setAlignment("none");
      setSelectedFile(null);
      setFilePreview(null);
      setUploading(false);
      setUploadError("");
      setUploadSuccess(false);
    }
  }, [isOpen]);

  // When image URL changes or loads, calculate natural dimensions
  const handleUrlChange = (newUrl) => {
    const resolved = resolveUploadUrl(newUrl);
    setImageUrl(resolved || newUrl);
    if (!resolved) return;

    const img = new Image();
    img.src = resolved;
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      setWidth(String(w));
      setHeight(String(h));
      if (h > 0) setAspectRatio(w / h);
    };
  };

  const handleWidthChange = (val) => {
    setWidth(val);
    const numW = parseFloat(val);
    if (lockRatio && aspectRatio && !isNaN(numW)) {
      setHeight(String(Math.round(numW / aspectRatio)));
    }
  };

  const handleHeightChange = (val) => {
    setHeight(val);
    const numH = parseFloat(val);
    if (lockRatio && aspectRatio && !isNaN(numH)) {
      setWidth(String(Math.round(numH * aspectRatio)));
    }
  };

  // Handle local file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setUploadError("");
    setUploadSuccess(false);

    // Create thumbnail preview
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFilePreview(ev.target?.result);
    };
    reader.readAsDataURL(file);
  };

  // Upload to server
  const handleUploadToServer = async () => {
    if (!selectedFile) {
      setUploadError("Please choose a file to upload first.");
      return;
    }

    setUploading(true);
    setUploadError("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await lmsAPI.uploadTestImage(formData);
      if (res.data?.success && res.data?.url) {
        const fullUrl = resolveUploadUrl(res.data.url);
        setImageUrl(fullUrl);
        setUploadSuccess(true);
        handleUrlChange(fullUrl);

        // Switch to Image Info tab after 500ms
        setTimeout(() => {
          setActiveTab("info");
        }, 500);
      } else {
        setUploadError(res.data?.message || "Failed to upload image");
      }
    } catch (err) {
      console.error("Upload error:", err);
      setUploadError(err.response?.data?.message || "Server upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  // Confirm and insert into editor
  const handleConfirm = () => {
    if (!imageUrl.trim()) {
      alert("Please provide an Image URL or upload a file first.");
      return;
    }

    const cleanUrl = resolveUploadUrl(imageUrl.trim());
    const cleanAlt = altText.trim() || "Image";
    const w = width ? `${parseInt(width, 10)}px` : "";
    const h = height ? `${parseInt(height, 10)}px` : "";

    let html = "";
    if (alignment === "center") {
      html = `\n<div style="text-align:center; margin:8px 0;"><img src="${cleanUrl}" alt="${cleanAlt}" style="max-width:100%; ${w ? `width:${w};` : ""} ${h ? `height:${h};` : ""} border-radius:4px; box-shadow:0 1px 3px rgba(0,0,0,0.1);" /></div>\n`;
    } else if (alignment === "left") {
      html = `\n<img src="${cleanUrl}" alt="${cleanAlt}" style="max-width:100%; ${w ? `width:${w};` : ""} ${h ? `height:${h};` : ""} float:left; margin:4px 12px 6px 0; border-radius:4px;" />\n`;
    } else if (alignment === "right") {
      html = `\n<img src="${cleanUrl}" alt="${cleanAlt}" style="max-width:100%; ${w ? `width:${w};` : ""} ${h ? `height:${h};` : ""} float:right; margin:4px 0 6px 12px; border-radius:4px;" />\n`;
    } else {
      html = `\n<img src="${cleanUrl}" alt="${cleanAlt}" style="max-width:100%; ${w ? `width:${w};` : ""} ${h ? `height:${h};` : ""} vertical-align:middle; margin:4px 0; border-radius:4px;" />\n`;
    }

    onInsertImage(html);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(15, 23, 42, 0.6)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          background: "#ffffff",
          borderRadius: "8px",
          boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2), 0 8px 10px -6px rgba(0,0,0,0.1)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          border: "1px solid #cbd5e1",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* CKEditor-Style Modal Header */}
        <div
          style={{
            background: "#f1f5f9",
            borderBottom: "1px solid #cbd5e1",
            padding: "10px 14px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "14px", color: "#1e293b" }}>
            <ImageIcon size={16} color="#0284c7" />
            Image Properties
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#64748b",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              borderRadius: "4px",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Headers */}
        <div
          style={{
            display: "flex",
            borderBottom: "1px solid #cbd5e1",
            background: "#f8fafc",
            padding: "0 10px",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            style={{
              padding: "8px 16px",
              border: "none",
              background: activeTab === "info" ? "#ffffff" : "transparent",
              borderBottom: activeTab === "info" ? "2px solid #0284c7" : "2px solid transparent",
              fontWeight: activeTab === "info" ? 700 : 500,
              color: activeTab === "info" ? "#0284c7" : "#475569",
              fontSize: "13px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <LinkIcon size={13} />
            Image Info
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("upload")}
            style={{
              padding: "8px 16px",
              border: "none",
              background: activeTab === "upload" ? "#ffffff" : "transparent",
              borderBottom: activeTab === "upload" ? "2px solid #0284c7" : "2px solid transparent",
              fontWeight: activeTab === "upload" ? 700 : 500,
              color: activeTab === "upload" ? "#0284c7" : "#475569",
              fontSize: "13px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Upload size={13} />
            Upload File
          </button>
        </div>

        {/* Tab Body */}
        <div style={{ padding: "16px 20px", minHeight: "280px" }}>
          {/* TAB 1: UPLOAD (Direct File Chooser matching CKEditor Screenshot 4) */}
          {activeTab === "upload" && (
            <div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155", marginBottom: "12px" }}>
                Send it to the Server
              </div>

              {/* File Input Box */}
              <div
                style={{
                  border: "2px dashed #cbd5e1",
                  borderRadius: "8px",
                  padding: "20px",
                  textAlign: "center",
                  background: "#f8fafc",
                  marginBottom: "16px",
                  cursor: "pointer",
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />

                {filePreview ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                    <img
                      src={filePreview}
                      alt="Thumbnail"
                      style={{ maxHeight: "120px", maxWidth: "100%", borderRadius: "4px", objectFit: "contain" }}
                    />
                    <div style={{ fontSize: "12px", color: "#334155", fontWeight: 600 }}>
                      {selectedFile?.name} ({(selectedFile?.size / 1024).toFixed(1)} KB)
                    </div>
                    <span style={{ fontSize: "11px", color: "#0284c7" }}>Click to change image</span>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                    <div
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "50%",
                        background: "#e0f2fe",
                        color: "#0284c7",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Upload size={22} />
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#1e293b" }}>
                      Click to choose an image from your computer
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748b" }}>
                      Supports PNG, JPG, JPEG, WebP, GIF, SVG (Up to 10MB)
                    </div>
                  </div>
                )}
              </div>

              {/* Upload Action Button (Matching Screenshot 4: "Send it to the Server") */}
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button
                  type="button"
                  onClick={handleUploadToServer}
                  disabled={!selectedFile || uploading}
                  style={{
                    padding: "8px 16px",
                    background: selectedFile ? "#0284c7" : "#cbd5e1",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "4px",
                    fontWeight: 600,
                    fontSize: "13px",
                    cursor: selectedFile && !uploading ? "pointer" : "not-allowed",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  {uploading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Uploading to Server...
                    </>
                  ) : (
                    <>
                      <Upload size={14} /> Send it to the Server
                    </>
                  )}
                </button>

                {uploadSuccess && (
                  <span style={{ fontSize: "12px", color: "#16a34a", fontWeight: 600, display: "flex", alignItems: "center", gap: "4px" }}>
                    <Check size={14} /> Uploaded successfully!
                  </span>
                )}
              </div>

              {uploadError && (
                <div style={{ marginTop: "10px", fontSize: "12px", color: "#ef4444", display: "flex", alignItems: "center", gap: "4px" }}>
                  <AlertCircle size={14} /> {uploadError}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: IMAGE INFO (Matching CKEditor Screenshot 3) */}
          {activeTab === "info" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {/* URL Field + Browse/Upload Button */}
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
                  URL : <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    placeholder="https://... or /uploads/test_images/image.png"
                    value={imageUrl}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    style={{
                      flex: 1,
                      padding: "6px 10px",
                      borderRadius: "4px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13px",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveTab("upload")}
                    style={{
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "4px",
                      padding: "6px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#334155",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Browse / Upload
                  </button>
                </div>
              </div>

              {/* Alternative Text */}
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
                  Alternative Text :
                </label>
                <input
                  type="text"
                  placeholder="Short description for accessibility or caption"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "6px 10px",
                    borderRadius: "4px",
                    border: "1px solid #cbd5e1",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Width, Height & Alignment Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                {/* Dimensions */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                      Dimensions (px) :
                    </label>
                    <button
                      type="button"
                      onClick={() => setLockRatio((p) => !p)}
                      title={lockRatio ? "Aspect ratio locked" : "Aspect ratio unlocked"}
                      style={{
                        background: "transparent",
                        border: "none",
                        fontSize: "11px",
                        cursor: "pointer",
                        color: lockRatio ? "#0284c7" : "#94a3b8",
                      }}
                    >
                      {lockRatio ? "🔒 Lock" : "🔓 Free"}
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <input
                      type="number"
                      placeholder="Width"
                      value={width}
                      onChange={(e) => handleWidthChange(e.target.value)}
                      style={{ width: "75px", padding: "5px", fontSize: "12px", border: "1px solid #cbd5e1", borderRadius: "4px" }}
                    />
                    <span style={{ color: "#94a3b8" }}>×</span>
                    <input
                      type="number"
                      placeholder="Height"
                      value={height}
                      onChange={(e) => handleHeightChange(e.target.value)}
                      style={{ width: "75px", padding: "5px", fontSize: "12px", border: "1px solid #cbd5e1", borderRadius: "4px" }}
                    />
                  </div>
                </div>

                {/* Alignment */}
                <div>
                  <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
                    Alignment :
                  </label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", fontSize: "12px" }}>
                    {[
                      { val: "none", label: "None" },
                      { val: "left", label: "Left" },
                      { val: "center", label: "Center" },
                      { val: "right", label: "Right" },
                    ].map((opt) => (
                      <label key={opt.val} style={{ display: "inline-flex", alignItems: "center", gap: "3px", cursor: "pointer" }}>
                        <input
                          type="radio"
                          name="imgAlignment"
                          value={opt.val}
                          checked={alignment === opt.val}
                          onChange={() => setAlignment(opt.val)}
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Preview Box */}
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
                  Preview :
                </label>
                <div
                  style={{
                    height: "110px",
                    overflowY: "auto",
                    padding: "8px 12px",
                    background: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: "4px",
                    fontSize: "12px",
                    color: "#475569",
                  }}
                >
                  {imageUrl ? (
                    <div>
                      {alignment === "center" ? (
                        <div style={{ textAlign: "center" }}>
                          <img
                            src={resolveUploadUrl(imageUrl)}
                            alt={altText || "Preview"}
                            style={{
                              maxWidth: "100%",
                              maxHeight: "90px",
                              width: width ? `${width}px` : undefined,
                              height: height ? `${height}px` : undefined,
                              borderRadius: "4px",
                            }}
                          />
                        </div>
                      ) : (
                        <div>
                          <img
                            src={resolveUploadUrl(imageUrl)}
                            alt={altText || "Preview"}
                            style={{
                              maxWidth: "100%",
                              maxHeight: "90px",
                              width: width ? `${width}px` : undefined,
                              height: height ? `${height}px` : undefined,
                              float: alignment === "left" ? "left" : alignment === "right" ? "right" : "none",
                              margin: alignment === "left" ? "0 8px 4px 0" : alignment === "right" ? "0 0 4px 8px" : "0",
                              borderRadius: "4px",
                            }}
                          />
                          <span>
                            Sample passage text showing how the question or option text wraps naturally around your diagram.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                      No image selected yet. Switch to the Upload File tab to pick an image from your computer.
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dialog Footer Actions (CKEditor Standard: [Cancel] & [OK]) */}
        <div
          style={{
            background: "#f8fafc",
            borderTop: "1px solid #cbd5e1",
            padding: "10px 16px",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "6px 14px",
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: "4px",
              color: "#334155",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            style={{
              padding: "6px 16px",
              background: imageUrl ? "#0284c7" : "#94a3b8",
              border: "none",
              borderRadius: "4px",
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 600,
              cursor: imageUrl ? "pointer" : "not-allowed",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <Check size={14} /> OK
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImagePropertiesModal;
