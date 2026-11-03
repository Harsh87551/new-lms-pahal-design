import { useState, useEffect } from "react";
import {
  Globe,
  Building2,
  MessageSquare,
  Bot,
  Mail,
  Share2,
  Bell,
  Image,
  QrCode,
  CheckCircle2,
  AlertCircle,
  X,
  ExternalLink,
  RefreshCw,
  Save,
  UploadCloud,
  RotateCcw,
  Eye,
  EyeOff,
  Phone,
  Lock,
  AtSign,
  Send,
  Info,
} from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { showConfirm } from "../utils/sweetalert";
import "./WebsiteSettingsPage.css";
import OperationalSettingsPage from "./OperationalSettingsPage";

// Social Media Brand Emblem Icons (Crisp inline SVG)
const SocialBrandIcon = ({ type }) => {
  switch (type) {
    case "facebook":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="#1877F2">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case "instagram":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="#E4405F">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
        </svg>
      );
    case "twitter":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#0f172a">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="#0A66C2">
          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
        </svg>
      );
    case "pinterest":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="#BD081C">
          <path d="M12 0c-6.627 0-12 5.372-12 12 0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345-.09.375-.291 1.199-.332 1.357-.053.224-.177.271-.409.164-1.528-.711-2.483-2.943-2.483-4.736 0-3.856 2.802-7.397 8.081-7.397 4.244 0 7.537 3.024 7.537 7.061 0 4.216-2.657 7.61-6.345 7.61-1.239 0-2.404-.644-2.803-1.406l-.762 2.906c-.276 1.057-1.023 2.383-1.524 3.197 1.127.348 2.324.538 3.563.538 6.627 0 12-5.373 12-12 0-6.628-5.373-12-12-12z" />
        </svg>
      );
    case "youtube":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="#FF0000">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case "telegram":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="#24A1DE">
          <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.196 1.006.128.832.942z" />
        </svg>
      );
    default:
      return <Share2 size={15} color="#64748b" />;
  }
};

export const WebsiteSettingsView = () => {
  const [loading, setLoading] = useState(true);
  const [submittingSection, setSubmittingSection] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // QR Modal
  const [showQrModal, setShowQrModal] = useState(false);

  // Password / Secret View Toggles
  const [showAuthToken, setShowAuthToken] = useState(false);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);

  // Contact Form
  const [institute, setInstitute] = useState("");

  // Unofficial WhatsApp API Form
  const [whatsappurl, setWhatsappurl] = useState("");
  const [wapiinstanceid, setWapiinstanceid] = useState("");
  const [wapitoken, setWapitoken] = useState("");
  const [whatsapp_groupid, setWhatsappGroupid] = useState("");
  const [senduserwa, setSenduserwa] = useState(false);
  const [presentin, setPresentin] = useState(false);
  const [presentout, setPresentout] = useState(false);
  const [presentremark, setPresentremark] = useState(false);
  const [sendwagroup, setSendwagroup] = useState(false);
  const [whatsappnumber, setWhatsappnumber] = useState("");
  const [supportnumber, setSupportnumber] = useState("");

  // Official WhatsApp API Form
  const [authtoken, setAuthtoken] = useState("");
  const [phoneid, setPhoneid] = useState("");
  const [businessid, setBusinessid] = useState("");
  const [appid, setAppid] = useState("");

  // SMTP Email Form
  const [smtphost, setSmtphost] = useState("");
  const [smtpport, setSmtpport] = useState("");
  const [smtpusername, setSmtpusername] = useState("");
  const [smtppassword, setSmtppassword] = useState("");
  const [smtpfrom, setSmtpfrom] = useState("");
  const [senduseremail, setSenduseremail] = useState(false);
  const [adminemail, setAdminemail] = useState("");

  // Social Media Form
  const [facebook, setFacebook] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");
  const [linkdin, setLinkdin] = useState("");
  const [pintrest, setPintrest] = useState("");
  const [youtube, setYoutube] = useState("");
  const [telegram, setTelegram] = useState("");

  // Panel PopUp Notification Form
  const [supernotification, setSupernotification] = useState("0");
  const [remarks, setRemarks] = useState("");

  // Main Images
  const [favicon, setFavicon] = useState("");
  const [defaultpic, setDefaultpic] = useState("");
  const [logo, setLogo] = useState("");

  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const populateSettingsState = (s) => {
    setInstitute(s.institute ?? "");
    setWhatsappurl(s.whatsappurl ?? "");
    setWapiinstanceid(s.wapiinstanceid ?? "");
    setWapitoken(s.wapitoken ?? "");
    setWhatsappGroupid(s.whatsapp_groupid ?? "");
    setSenduserwa(Number(s.senduserwa) === 1);
    setPresentin(Number(s.presentin) === 1);
    setPresentout(Number(s.presentout) === 1);
    setPresentremark(Number(s.presentremark) === 1);
    setSendwagroup(Number(s.sendwagroup) === 1);
    setWhatsappnumber(s.whatsappnumber || s.callnumber || "");
    setSupportnumber(s.callnumber || s.whatsappnumber || "");
    setAuthtoken(s.authtoken ?? "");
    setPhoneid(s.phoneid ?? "");
    setBusinessid(s.businessid ?? "");
    setAppid(s.appid ?? "");
    setSmtphost(s.smtphost ?? "");
    setSmtpport(s.smtpport ? String(s.smtpport) : "");
    setSmtpusername(s.smtpusername ?? "");
    setSmtppassword(s.smtppassword ?? "");
    setSmtpfrom(s.smtpfrom ?? "");
    setSenduseremail(Number(s.senduseremail) === 1);
    setAdminemail(s.adminemail ?? "");
    setFacebook(s.facebook ?? "");
    setInstagram(s.instagram ?? "");
    setTwitter(s.twitter ?? "");
    setLinkdin(s.linkdin ?? "");
    setPintrest(s.pintrest ?? "");
    setYoutube(s.youtube ?? "");
    setTelegram(s.telegram ?? "");
    setSupernotification(
      s.supernotification !== undefined ? String(s.supernotification) : "0"
    );
    setRemarks(s.remarks ?? "");
    setFavicon(s.favicon ?? "");
    setDefaultpic(s.defaultpic ?? "");
    setLogo(s.logo ?? "");
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getWebsiteSettings();
      if (res.data?.success && res.data?.settings) {
        populateSettingsState(res.data.settings);
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
      showToast("error", "Failed to load website settings from server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    crmAPI
      .getWebsiteSettings()
      .then((res) => {
        if (!isMounted) return;
        if (res.data?.success && res.data?.settings) {
          populateSettingsState(res.data.settings);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error("Failed to load settings:", err);
        showToast("error", "Failed to load website settings from server");
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Update Section Handler
  const handleUpdate = async (mode, payload) => {
    setSubmittingSection(mode);
    try {
      const res = await crmAPI.updateWebsiteSettings(payload, { mode });
      if (res.data?.success) {
        showToast("success", res.data?.message || "Settings updated successfully");
        await loadSettings();
      } else {
        showToast("error", res.data?.message || "Failed to update configuration");
      }
    } catch (err) {
      console.error(`Error updating section ${mode}:`, err);
      showToast("error", err.response?.data?.message || "Server error occurred");
    } finally {
      setSubmittingSection(null);
    }
  };

  // Image Upload helper
  const handleImageUpload = (column, file) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result;
      if (column === "favicon") setFavicon(base64Data);
      if (column === "defaultpic") setDefaultpic(base64Data);
      if (column === "logo") setLogo(base64Data);
      await handleUpdate("images", { [column]: base64Data });
    };
    reader.readAsDataURL(file);
  };

  // Image Remove / Make Default helper
  const handleMakeDefault = async (column) => {
    const label =
      column === "favicon"
        ? "Favicon"
        : column === "defaultpic"
        ? "Default Avatar"
        : "Header Logo";

    const confirmed = await showConfirm(
      `Are you sure you want to restore the default ${label}?`,
      { isDanger: false }
    );
    if (confirmed) {
      if (column === "favicon") setFavicon("");
      if (column === "defaultpic") setDefaultpic("");
      if (column === "logo") setLogo("");
      await handleUpdate("removepic", { column });
    }
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="ws-modern-wrap">
      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className={`ws-toast ${toastMessage.type}`}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {toastMessage.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertCircle size={18} />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button
            type="button"
            className="ws-toast-close"
            onClick={() => setToastMessage(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Top Page Header */}
      <div className="ws-page-header">
        <div className="ws-header-title-block">
          <div className="ws-header-title-row">
            <div className="ws-title-icon-badge">
              <Globe size={22} />
            </div>
            <div>
              <h1 className="ws-page-title">Website Settings & Integrations</h1>
              <p className="ws-page-subtitle">
                Configure organization profile, messaging gateways, SMTP mail servers, social links, and visual branding assets.
              </p>
            </div>
          </div>
        </div>
        <div className="ws-header-actions">
          <button
            type="button"
            className="ws-btn-secondary"
            onClick={loadSettings}
            disabled={loading}
            title="Reload settings from database"
          >
            <RefreshCw size={14} className={loading ? "ws-spinner" : ""} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            className="ws-btn-qr"
            onClick={() => setShowQrModal(true)}
            title="Scan WhatsApp Web QR Code"
          >
            <QrCode size={15} />
            <span>Scan WhatsApp QR</span>
          </button>
        </div>
      </div>

      {/* Quick Anchor Navigation Pills */}
      <div className="ws-quick-nav">
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-contact")}
        >
          <Building2 size={13} color="#6366f1" /> Organization
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-wapi")}
        >
          <MessageSquare size={13} color="#10b981" /> WhatsApp Gateway
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-owapi")}
        >
          <Bot size={13} color="#0284c7" /> Meta Official API
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-smtp")}
        >
          <Mail size={13} color="#8b5cf6" /> SMTP Email
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-social")}
        >
          <Share2 size={13} color="#f43f5e" /> Social Handles
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-notice")}
        >
          <Bell size={13} color="#f59e0b" /> Staff PopUp
        </button>
        <button
          type="button"
          className="ws-nav-pill"
          onClick={() => scrollToSection("sec-branding")}
        >
          <Image size={13} color="#14b8a6" /> Brand Media
        </button>
      </div>

      {loading ? (
        <div className="ws-loading-state">
          <div className="ws-spinner"></div>
          <span>Loading website configuration and credentials...</span>
        </div>
      ) : (
        <div className="ws-two-columns">
          {/* ================= LEFT COLUMN ================= */}
          <div className="ws-left-column">
            {/* 1. Contact Details */}
            <div className="ws-card" id="sec-contact">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-indigo">
                    <Building2 size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">Organization Profile</h3>
                    <p className="ws-card-subtitle">Primary institution and brand naming</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("contact", { institute });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Institute / Organization Name</span>
                    </label>
                    <div className="ws-input-wrapper">
                      <div className="ws-input-prefix-icon">
                        <Building2 size={15} />
                      </div>
                      <input
                        type="text"
                        className="ws-input has-prefix"
                        value={institute}
                        onChange={(e) => setInstitute(e.target.value)}
                        placeholder="e.g. PAHAL DESIGN ENTERPRISE"
                      />
                    </div>
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "contact"}
                  >
                    {submittingSection === "contact" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "contact" ? "Saving..." : "Save Details"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 2. Unofficial WhatsApp API */}
            <div className="ws-card" id="sec-wapi">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-emerald">
                    <MessageSquare size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">WhatsApp Gateway (Unofficial)</h3>
                    <p className="ws-card-subtitle">Automated response bots & group alerts</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="ws-btn-qr"
                  onClick={() => setShowQrModal(true)}
                >
                  <QrCode size={14} />
                  <span>Scan QR Code</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("wapi", {
                    whatsappurl,
                    wapiinstanceid,
                    wapitoken,
                    whatsapp_groupid,
                    senduserwa: senduserwa ? 1 : 0,
                    presentin: presentin ? 1 : 0,
                    presentout: presentout ? 1 : 0,
                    presentremark: presentremark ? 1 : 0,
                    sendwagroup: sendwagroup ? 1 : 0,
                  });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-info-banner">
                    <Info size={16} className="ws-info-banner-icon" />
                    <div className="ws-info-banner-content">
                      To send WhatsApp messages to leads or groups,{" "}
                      <a
                        href="#scan"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowQrModal(true);
                        }}
                      >
                        scan the QR code
                      </a>{" "}
                      using your official WhatsApp sender number. Deliverability depends on account status.
                      {supportnumber && (
                        <span>
                          {" "}For integration support, call:{" "}
                          <span className="ws-support-chip">
                            <Phone size={10} /> {supportnumber}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>WhatsApp Gateway URL</span>
                    </label>
                    <div className="ws-input-wrapper">
                      <div className="ws-input-prefix-icon">
                        <Globe size={15} />
                      </div>
                      <input
                        type="text"
                        className="ws-input has-prefix"
                        value={whatsappurl}
                        onChange={(e) => setWhatsappurl(e.target.value)}
                        placeholder="https://apiauto.in/api/send"
                      />
                    </div>
                  </div>

                  <div className="ws-grid-2">
                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>Instance ID</span>
                        <a
                          href="https://apiauto.in/whatsapp_profile"
                          target="_blank"
                          rel="noreferrer"
                          className="ws-external-link"
                        >
                          <span>View</span>
                          <ExternalLink size={10} />
                        </a>
                      </label>
                      <input
                        type="text"
                        className="ws-input"
                        value={wapiinstanceid}
                        onChange={(e) => setWapiinstanceid(e.target.value)}
                        placeholder="e.g. 64B0..."
                      />
                    </div>

                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>Access Token</span>
                        <a
                          href="https://apiauto.in/whatsapp_profile"
                          target="_blank"
                          rel="noreferrer"
                          className="ws-external-link"
                        >
                          <span>View</span>
                          <ExternalLink size={10} />
                        </a>
                      </label>
                      <input
                        type="text"
                        className="ws-input"
                        value={wapitoken}
                        onChange={(e) => setWapitoken(e.target.value)}
                        placeholder="Token string..."
                      />
                    </div>
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>WhatsApp Group ID</span>
                      <a
                        href="https://apiauto.in/whatsapp_export_participants"
                        target="_blank"
                        rel="noreferrer"
                        className="ws-external-link"
                      >
                        <span>Export ID</span>
                        <ExternalLink size={10} />
                      </a>
                    </label>
                    <input
                      type="text"
                      className="ws-input"
                      value={whatsapp_groupid}
                      onChange={(e) => setWhatsappGroupid(e.target.value)}
                      placeholder="e.g. 919876543210-1629876543@g.us"
                    />
                  </div>

                  {/* Toggle 1: Sent response WhatsApp to all lead */}
                  <div className="ws-toggle-block">
                    <div className="ws-toggle-header-row">
                      <label className="ws-toggle-label-wrap">
                        <label className="ws-switch">
                          <input
                            type="checkbox"
                            checked={senduserwa}
                            onChange={(e) => setSenduserwa(e.target.checked)}
                          />
                          <span className="ws-slider"></span>
                        </label>
                        <span className="ws-toggle-text">
                          Send WhatsApp response to all leads from website or campaigns
                        </span>
                      </label>

                      {whatsappnumber && (
                        <a
                          href={`https://api.whatsapp.com/send?phone=91${whatsappnumber}&text=Test%20WhatsApp%20Message`}
                          target="_blank"
                          rel="noreferrer"
                          className="ws-action-pill-btn"
                          title="Open WhatsApp Web to test message"
                        >
                          <Send size={12} />
                          <span>Test WhatsApp ({whatsappnumber})</span>
                        </a>
                      )}
                    </div>

                    {/* Sub checkboxes */}
                    <div className="ws-sub-options-box">
                      <label className="ws-checkbox-item">
                        <input
                          type="checkbox"
                          checked={presentin}
                          onChange={(e) => setPresentin(e.target.checked)}
                        />
                        <span>Send remarks to all Staff at the time of Present In</span>
                      </label>

                      <label className="ws-checkbox-item">
                        <input
                          type="checkbox"
                          checked={presentout}
                          onChange={(e) => setPresentout(e.target.checked)}
                        />
                        <span>Send remarks to all Staff at the time of Present Out</span>
                      </label>

                      <label className="ws-checkbox-item">
                        <input
                          type="checkbox"
                          checked={presentremark}
                          onChange={(e) => setPresentremark(e.target.checked)}
                        />
                        <span>Send remarks to Staff at the time of Present Mark</span>
                      </label>
                    </div>
                  </div>

                  {/* Toggle 2: Send WhatsApp Team Group */}
                  <div className="ws-toggle-block">
                    <div className="ws-toggle-header-row">
                      <label className="ws-toggle-label-wrap">
                        <label className="ws-switch">
                          <input
                            type="checkbox"
                            checked={sendwagroup}
                            onChange={(e) => setSendwagroup(e.target.checked)}
                          />
                          <span className="ws-slider"></span>
                        </label>
                        <span className="ws-toggle-text">
                          Get lead details forwarded to WhatsApp team group
                        </span>
                      </label>

                      <button
                        type="button"
                        className="ws-action-pill-btn"
                        onClick={() =>
                          alert(
                            `Group testing message triggered for group: ${
                              whatsapp_groupid || "No group ID specified"
                            }`
                          )
                        }
                      >
                        <Send size={12} />
                        <span>Testing Group Message</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "wapi"}
                  >
                    {submittingSection === "wapi" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "wapi" ? "Updating..." : "Update WhatsApp Settings"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 3. Official WhatsApp API */}
            <div className="ws-card" id="sec-owapi">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-sky">
                    <Bot size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">Official WhatsApp API (Meta Cloud)</h3>
                    <p className="ws-card-subtitle">Direct Meta Developer Cloud Platform credentials</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("owapi", {
                    authtoken,
                    phoneid,
                    businessid,
                    appid,
                  });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Auth Token (Permanent System User Token)</span>
                    </label>
                    <div className="ws-input-wrapper">
                      <div className="ws-input-prefix-icon">
                        <Lock size={15} />
                      </div>
                      <input
                        type={showAuthToken ? "text" : "password"}
                        className="ws-input has-prefix has-suffix"
                        value={authtoken}
                        onChange={(e) => setAuthtoken(e.target.value)}
                        placeholder="EAAB..."
                      />
                      <button
                        type="button"
                        className="ws-input-suffix-btn"
                        onClick={() => setShowAuthToken(!showAuthToken)}
                        title={showAuthToken ? "Hide Token" : "Show Token"}
                      >
                        {showAuthToken ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="ws-grid-2">
                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>Phone Number ID</span>
                      </label>
                      <input
                        type="text"
                        className="ws-input"
                        value={phoneid}
                        onChange={(e) => setPhoneid(e.target.value)}
                        placeholder="e.g. 104273891..."
                      />
                    </div>

                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>Business Account ID</span>
                      </label>
                      <input
                        type="text"
                        className="ws-input"
                        value={businessid}
                        onChange={(e) => setBusinessid(e.target.value)}
                        placeholder="e.g. 293847291..."
                      />
                    </div>
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Meta App ID</span>
                    </label>
                    <input
                      type="text"
                      className="ws-input"
                      value={appid}
                      onChange={(e) => setAppid(e.target.value)}
                      placeholder="e.g. 849302910..."
                    />
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "owapi"}
                  >
                    {submittingSection === "owapi" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "owapi" ? "Updating..." : "Update Official API"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 4. SMTP Email Settings */}
            <div className="ws-card" id="sec-smtp">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-violet">
                    <Mail size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">SMTP Email Gateway</h3>
                    <p className="ws-card-subtitle">Outgoing mail server for transactional alerts</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("smtp", {
                    smtphost,
                    smtpport,
                    smtpusername,
                    smtppassword,
                    smtpfrom,
                    senduseremail: senduseremail ? 1 : 0,
                  });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-info-banner">
                    <Info size={16} className="ws-info-banner-icon" />
                    <div className="ws-info-banner-content">
                      Configure custom SMTP settings to send password reset links, lead alerts, and system notices.
                      {supportnumber && (
                        <span>
                          {" "}For SMTP setup assistance:{" "}
                          <span className="ws-support-chip">
                            <Phone size={10} /> {supportnumber}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="ws-grid-2">
                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>SMTP Host</span>
                      </label>
                      <input
                        type="text"
                        className="ws-input"
                        value={smtphost}
                        onChange={(e) => setSmtphost(e.target.value)}
                        placeholder="e.g. smtp.gmail.com or mail.domain.com"
                      />
                    </div>

                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>SMTP Port</span>
                      </label>
                      <input
                        type="number"
                        className="ws-input"
                        value={smtpport}
                        onChange={(e) => setSmtpport(e.target.value)}
                        placeholder="587, 465, or 25"
                      />
                    </div>
                  </div>

                  <div className="ws-grid-2">
                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>SMTP Username</span>
                      </label>
                      <div className="ws-input-wrapper">
                        <div className="ws-input-prefix-icon">
                          <AtSign size={14} />
                        </div>
                        <input
                          type="text"
                          className="ws-input has-prefix"
                          value={smtpusername}
                          onChange={(e) => setSmtpusername(e.target.value)}
                          placeholder="user@domain.com"
                        />
                      </div>
                    </div>

                    <div className="ws-form-group">
                      <label className="ws-form-label">
                        <span>SMTP Password</span>
                      </label>
                      <div className="ws-input-wrapper">
                        <div className="ws-input-prefix-icon">
                          <Lock size={14} />
                        </div>
                        <input
                          type={showSmtpPassword ? "text" : "password"}
                          className="ws-input has-prefix has-suffix"
                          value={smtppassword}
                          onChange={(e) => setSmtppassword(e.target.value)}
                          placeholder="Password / App Password"
                        />
                        <button
                          type="button"
                          className="ws-input-suffix-btn"
                          onClick={() => setShowSmtpPassword(!showSmtpPassword)}
                          title={showSmtpPassword ? "Hide Password" : "Show Password"}
                        >
                          {showSmtpPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Email From (Sender Header)</span>
                    </label>
                    <input
                      type="email"
                      className="ws-input"
                      value={smtpfrom}
                      onChange={(e) => setSmtpfrom(e.target.value)}
                      placeholder="no-reply@domain.com"
                    />
                  </div>

                  {/* Toggle: Send Email to all leads */}
                  <div className="ws-toggle-block">
                    <div className="ws-toggle-header-row">
                      <label className="ws-toggle-label-wrap">
                        <label className="ws-switch">
                          <input
                            type="checkbox"
                            checked={senduseremail}
                            onChange={(e) => setSenduseremail(e.target.checked)}
                          />
                          <span className="ws-slider"></span>
                        </label>
                        <span className="ws-toggle-text">
                          Send email confirmation to all leads from website or campaigns
                        </span>
                      </label>

                      {adminemail && (
                        <a
                          href={`mailto:${adminemail}?subject=Test%20Email&body=Test%20SMTP%20Settings`}
                          className="ws-action-pill-btn"
                          title="Send test email via default mail client"
                        >
                          <Mail size={12} />
                          <span>Test Email ({adminemail})</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "smtp"}
                  >
                    {submittingSection === "smtp" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "smtp" ? "Saving..." : "Update SMTP Server"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* ================= RIGHT COLUMN ================= */}
          <div className="ws-right-column">
            {/* 1. Social Media Profile */}
            <div className="ws-card" id="sec-social">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-rose">
                    <Share2 size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">Social Media Handles</h3>
                    <p className="ws-card-subtitle">Public URLs displayed on landing & lead forms</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("social", {
                    facebook,
                    instagram,
                    twitter,
                    linkdin,
                    pintrest,
                    youtube,
                    telegram,
                  });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-info-banner">
                    <Info size={16} className="ws-info-banner-icon" />
                    <div className="ws-info-banner-content">
                      These handles will automatically appear on public lead acquisition pages (e.g. <code>/lead/0/0/0</code>) and enquiry thank-you portals.
                    </div>
                  </div>

                  <div className="ws-social-grid">
                    {/* Facebook */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="Facebook">
                        <SocialBrandIcon type="facebook" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={facebook}
                        onChange={(e) => setFacebook(e.target.value)}
                        placeholder="https://facebook.com/your-page"
                      />
                    </div>

                    {/* Instagram */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="Instagram">
                        <SocialBrandIcon type="instagram" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        placeholder="https://instagram.com/your-handle"
                      />
                    </div>

                    {/* Twitter */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="Twitter / X">
                        <SocialBrandIcon type="twitter" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={twitter}
                        onChange={(e) => setTwitter(e.target.value)}
                        placeholder="https://x.com/your-handle"
                      />
                    </div>

                    {/* LinkedIn */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="LinkedIn">
                        <SocialBrandIcon type="linkedin" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={linkdin}
                        onChange={(e) => setLinkdin(e.target.value)}
                        placeholder="https://linkedin.com/company/your-company"
                      />
                    </div>

                    {/* Pinterest */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="Pinterest">
                        <SocialBrandIcon type="pinterest" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={pintrest}
                        onChange={(e) => setPintrest(e.target.value)}
                        placeholder="https://pinterest.com/your-board"
                      />
                    </div>

                    {/* YouTube */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="YouTube">
                        <SocialBrandIcon type="youtube" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={youtube}
                        onChange={(e) => setYoutube(e.target.value)}
                        placeholder="https://youtube.com/@your-channel"
                      />
                    </div>

                    {/* Telegram */}
                    <div className="ws-social-input-row">
                      <div className="ws-social-brand-box" title="Telegram">
                        <SocialBrandIcon type="telegram" />
                      </div>
                      <input
                        type="text"
                        className="ws-social-input"
                        value={telegram}
                        onChange={(e) => setTelegram(e.target.value)}
                        placeholder="https://t.me/your-channel"
                      />
                    </div>
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "social"}
                  >
                    {submittingSection === "social" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "social" ? "Updating..." : "Update Social Links"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 2. Panel PopUp Notification Status */}
            <div className="ws-card" id="sec-notice">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-amber">
                    <Bell size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">Staff Dashboard PopUp Announcement</h3>
                    <p className="ws-card-subtitle">Broadcast message displayed to staff on login</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdate("panelnote", { supernotification, remarks });
                }}
              >
                <div className="ws-card-body">
                  <div className="ws-info-banner">
                    <Info size={16} className="ws-info-banner-icon" />
                    <div className="ws-info-banner-content">
                      When set to &quot;Display&quot;, this broadcast announcement will automatically pop up on the CRM dashboard of each staff member as soon as they log in.
                    </div>
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Broadcast PopUp Status</span>
                    </label>
                    <Select
                      value={{
                        value: String(supernotification),
                        label: String(supernotification) === "1" ? "🟢 Display Announcement" : "⚪ Hide Announcement",
                      }}
                      onChange={(opt) => {
                        if (opt) setSupernotification(opt.value);
                      }}
                      options={[
                        { value: "1", label: "🟢 Display Announcement" },
                        { value: "0", label: "⚪ Hide Announcement" },
                      ]}
                      styles={standard38SelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                    />
                  </div>

                  <div className="ws-form-group">
                    <label className="ws-form-label">
                      <span>Notification Message / Details</span>
                    </label>
                    <textarea
                      className="ws-textarea"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Type the announcement message to display to your team..."
                    />
                  </div>
                </div>

                <div className="ws-card-footer">
                  <button
                    type="submit"
                    className="ws-btn-primary"
                    disabled={submittingSection === "panelnote"}
                  >
                    {submittingSection === "panelnote" ? (
                      <RefreshCw size={14} className="ws-spinner" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{submittingSection === "panelnote" ? "Saving..." : "Save Announcement"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 3. Main Images & Assets */}
            <div className="ws-card" id="sec-branding">
              <div className="ws-card-header">
                <div className="ws-card-header-left">
                  <div className="ws-card-icon-badge ws-badge-teal">
                    <Image size={18} />
                  </div>
                  <div className="ws-card-title-group">
                    <h3 className="ws-card-title">Brand Identity & Visual Assets</h3>
                    <p className="ws-card-subtitle">Favicon, Default Avatar, and CRM Header Logo</p>
                  </div>
                </div>
              </div>

              <div className="ws-card-body">
                <div className="ws-assets-container">
                  {/* Favicon */}
                  <div className="ws-asset-card">
                    <div className="ws-asset-info">
                      <h4 className="ws-asset-name">Favicon Browser Icon</h4>
                      <div className="ws-asset-specs">
                        <span>Recommended dimension:</span>
                        <span className="ws-asset-badge">25 × 25 px</span>
                      </div>
                      <div className="ws-asset-actions">
                        <button
                          type="button"
                          className="ws-asset-btn-default"
                          onClick={() => handleMakeDefault("favicon")}
                          title="Restore default favicon"
                        >
                          <RotateCcw size={11} />
                          <span>Make Default</span>
                        </button>
                      </div>
                    </div>

                    <div
                      className="ws-asset-preview-box"
                      style={{ width: "64px", height: "64px" }}
                      title="Click to upload Favicon icon"
                    >
                      {favicon ? (
                        <img src={favicon} alt="Favicon" />
                      ) : (
                        <div className="ws-asset-placeholder">
                          <UploadCloud size={20} color="#94a3b8" />
                          <span style={{ fontSize: "10px" }}>Icon</span>
                        </div>
                      )}
                      <div className="ws-asset-overlay">
                        <UploadCloud size={16} />
                        <span>Upload</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleImageUpload("favicon", e.target.files[0]);
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Default Profile Pic */}
                  <div className="ws-asset-card">
                    <div className="ws-asset-info">
                      <h4 className="ws-asset-name">Default Profile Avatar</h4>
                      <div className="ws-asset-specs">
                        <span>Recommended dimension:</span>
                        <span className="ws-asset-badge">150 × 150 px</span>
                      </div>
                      <div className="ws-asset-actions">
                        <button
                          type="button"
                          className="ws-asset-btn-default"
                          onClick={() => handleMakeDefault("defaultpic")}
                          title="Restore default avatar"
                        >
                          <RotateCcw size={11} />
                          <span>Make Default</span>
                        </button>
                      </div>
                    </div>

                    <div
                      className="ws-asset-preview-box"
                      style={{ width: "80px", height: "80px", borderRadius: "12px" }}
                      title="Click to upload Default Avatar"
                    >
                      {defaultpic ? (
                        <img src={defaultpic} alt="Default Avatar" />
                      ) : (
                        <div className="ws-asset-placeholder">
                          <UploadCloud size={22} color="#94a3b8" />
                          <span style={{ fontSize: "10.5px" }}>Avatar</span>
                        </div>
                      )}
                      <div className="ws-asset-overlay">
                        <UploadCloud size={16} />
                        <span>Upload</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleImageUpload("defaultpic", e.target.files[0]);
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Header Logo */}
                  <div className="ws-asset-card">
                    <div className="ws-asset-info">
                      <h4 className="ws-asset-name">Header Brand Logo</h4>
                      <div className="ws-asset-specs">
                        <span>Recommended dimension:</span>
                        <span className="ws-asset-badge">275 × 50 px</span>
                      </div>
                      <div className="ws-asset-actions">
                        <button
                          type="button"
                          className="ws-asset-btn-default"
                          onClick={() => handleMakeDefault("logo")}
                          title="Restore default logo"
                        >
                          <RotateCcw size={11} />
                          <span>Make Default</span>
                        </button>
                      </div>
                    </div>

                    <div
                      className="ws-asset-preview-box"
                      style={{ width: "160px", height: "54px" }}
                      title="Click to upload Header Logo"
                    >
                      {logo ? (
                        <img src={logo} alt="Header Logo" />
                      ) : (
                        <div className="ws-asset-placeholder">
                          <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b" }}>
                            PAHAL DESIGN
                          </span>
                          <span style={{ fontSize: "10px", color: "#94a3b8" }}>Upload Logo</span>
                        </div>
                      )}
                      <div className="ws-asset-overlay">
                        <UploadCloud size={16} />
                        <span>Upload</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleImageUpload("logo", e.target.files[0]);
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp QR Code Setup Modal */}
      {showQrModal && (
        <div className="ws-modal-overlay" onClick={() => setShowQrModal(false)}>
          <div className="ws-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="ws-modal-header">
              <div className="ws-modal-title-group">
                <div
                  className="ws-card-icon-badge ws-badge-emerald"
                  style={{ width: "32px", height: "32px", borderRadius: "8px" }}
                >
                  <QrCode size={16} />
                </div>
                <h3 className="ws-modal-title">WhatsApp QR Code Gateway</h3>
              </div>
              <button
                type="button"
                className="ws-modal-close-btn"
                onClick={() => setShowQrModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="ws-modal-body" style={{ textAlign: "center" }}>
              <div className="ws-qr-frame">
                <svg width="190" height="190" viewBox="0 0 100 100" fill="#0f172a">
                  <rect width="100" height="100" fill="#ffffff" />
                  {/* Top-Left Corner Finder */}
                  <rect x="5" y="5" width="26" height="26" fill="#0f172a" />
                  <rect x="8" y="8" width="20" height="20" fill="#ffffff" />
                  <rect x="12" y="12" width="12" height="12" fill="#0f172a" />
                  {/* Top-Right Corner Finder */}
                  <rect x="69" y="5" width="26" height="26" fill="#0f172a" />
                  <rect x="72" y="8" width="20" height="20" fill="#ffffff" />
                  <rect x="76" y="12" width="12" height="12" fill="#0f172a" />
                  {/* Bottom-Left Corner Finder */}
                  <rect x="5" y="69" width="26" height="26" fill="#0f172a" />
                  <rect x="8" y="72" width="20" height="20" fill="#ffffff" />
                  <rect x="12" y="76" width="12" height="12" fill="#0f172a" />
                  {/* QR Pattern Data Dots */}
                  <rect x="36" y="8" width="6" height="6" />
                  <rect x="46" y="8" width="6" height="10" />
                  <rect x="56" y="8" width="6" height="6" />
                  <rect x="36" y="20" width="8" height="6" />
                  <rect x="50" y="20" width="12" height="6" />
                  <rect x="8" y="36" width="6" height="8" />
                  <rect x="20" y="36" width="10" height="6" />
                  <rect x="36" y="36" width="10" height="10" />
                  <rect x="52" y="36" width="6" height="6" />
                  <rect x="64" y="36" width="8" height="10" />
                  <rect x="78" y="36" width="14" height="6" />
                  <rect x="8" y="50" width="8" height="12" />
                  <rect x="22" y="52" width="6" height="8" />
                  <rect x="36" y="52" width="8" height="8" />
                  <rect x="50" y="48" width="12" height="6" />
                  <rect x="68" y="52" width="8" height="8" />
                  <rect x="82" y="48" width="10" height="12" />
                  <rect x="36" y="66" width="6" height="10" />
                  <rect x="48" y="66" width="10" height="6" />
                  <rect x="64" y="66" width="6" height="8" />
                  <rect x="76" y="66" width="16" height="6" />
                  <rect x="36" y="80" width="10" height="12" />
                  <rect x="52" y="80" width="6" height="6" />
                  <rect x="64" y="80" width="14" height="8" />
                  <rect x="84" y="78" width="8" height="14" />
                </svg>
              </div>

              <div className="ws-qr-instructions">
                <div className="ws-step-row">
                  <div className="ws-step-num">1</div>
                  <div>Open <b>WhatsApp</b> on your mobile device.</div>
                </div>
                <div className="ws-step-row">
                  <div className="ws-step-num">2</div>
                  <div>Tap <b>Settings</b> &gt; <b>Linked Devices</b> &gt; <b>Link a Device</b>.</div>
                </div>
                <div className="ws-step-row">
                  <div className="ws-step-num">3</div>
                  <div>
                    Point your camera at this QR code to connect instance:{" "}
                    <span className="ws-instance-tag">
                      {wapiinstanceid || "Pending Instance"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="ws-modal-footer">
              <button
                type="button"
                className="ws-btn-secondary"
                onClick={() => setShowQrModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const WebsiteSettingsPage = () => {
  return <OperationalSettingsPage defaultTab="settings" />;
};

export default WebsiteSettingsPage;
