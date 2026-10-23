import React, { useState, useEffect } from "react";
import { Pencil, CheckCircle, AlertCircle, X, QrCode } from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import { showConfirm } from "../utils/sweetalert";
import "./WebsiteSettingsPage.css";
import OperationalSettingsPage from "./OperationalSettingsPage";
export const WebsiteSettingsView = () => {
  const [loading, setLoading] = useState(true);
  const [submittingSection, setSubmittingSection] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  // QR Modal
  const [showQrModal, setShowQrModal] = useState(false);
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
    }, 4000);
  };
  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getWebsiteSettings();
      if (res.data?.success && res.data?.settings) {
        const s = res.data.settings;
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
          s.supernotification !== undefined ? String(s.supernotification) : "0",
        );
        setRemarks(s.remarks ?? "");
        setFavicon(s.favicon ?? "");
        setDefaultpic(s.defaultpic ?? "");
        setLogo(s.logo ?? "");
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
      showToast("error", "Failed to load website settings from database");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadSettings();
  }, []);
  // Update Section Handler
  const handleUpdate = async (mode, payload) => {
    setSubmittingSection(mode);
    try {
      const res = await crmAPI.updateWebsiteSettings(payload, { mode });
      if (res.data?.success) {
        showToast("success", res.data?.message || "Data updated successfully");
        await loadSettings();
      } else {
        showToast("error", res.data?.message || "Failed to update");
      }
    } catch (err) {
      console.error(`Error updating section ${mode}:`, err);
      showToast(
        "error",
        err.response?.data?.message || "Server error occurred",
      );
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
    const confirmed = await showConfirm(
      `Are you sure you want to make ${column} default?`,
      { isDanger: false },
    );
    if (confirmed) {
      if (column === "favicon") setFavicon("");
      if (column === "defaultpic") setDefaultpic("");
      if (column === "logo") setLogo("");
      await handleUpdate("removepic", { column });
    }
  };
  return (
    <div className="ws-content-wrap">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`ws-toast ${toastMessage.type}`}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {toastMessage.type === "success" ? (
              <CheckCircle size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            {toastMessage.text}
          </span>
          <button
            onClick={() => setToastMessage(null)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Box Header */}
      <div className="ws-box-header">WEBSITE SETTING</div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "40px 0", color: "#666" }}>
          Loading website settings...
        </div>
      ) : (
        <div className="ws-two-columns">
          {/* ================= LEFT COLUMN ================= */}
          <div className="ws-left-column">
            {/* 1. Contact Details */}
            <div className="ws-section-title">CONTACT DETAILS</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdate("contact", { institute });
              }}
            >
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">Organization</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={institute}
                        onChange={(e) => setInstitute(e.target.value)}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "contact"}
                >
                  <Pencil size={13} />
                  {submittingSection === "contact" ? "Updating..." : "Update"}
                </button>
              </div>
            </form>

            {/* 2. Unofficial WhatsApp API */}
            <div className="ws-section-title">
              <span>UNOFFICIAL WHATSAPP API</span>
              <span
                className="ws-badge-blue"
                onClick={() => setShowQrModal(true)}
              >
                SCAN QR CODE
              </span>
            </div>

            <div className="ws-info-box">
              To send WhatsApp messages to individuals or groups, please{" "}
              <a
                href="#scan"
                onClick={(e) => {
                  e.preventDefault();
                  setShowQrModal(true);
                }}
                style={{ color: "#0000ff", textDecoration: "underline" }}
              >
                Click Here
              </a>{" "}
              to scan the QR code using the WhatsApp number from which you
              intend to send messages. Kindly note that the number of messages
              you can send, as well as their deliverability, may depend on the
              status and reputation of your WhatsApp account. For integration
              support, feel free to contact us at{" "}
              {supportnumber ? <b>{supportnumber}</b> : ""}.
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
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">WhatsApp URL</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={whatsappurl}
                        onChange={(e) => setWhatsappurl(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">
                      Instance ID{" "}
                      <a
                        href="https://apiauto.in/whatsapp_profile"
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: "#0000ff",
                          fontSize: "11px",
                          textDecoration: "underline",
                        }}
                      >
                        View
                      </a>
                    </td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={wapiinstanceid}
                        onChange={(e) => setWapiinstanceid(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">
                      Access Token{" "}
                      <a
                        href="https://apiauto.in/whatsapp_profile"
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: "#0000ff",
                          fontSize: "11px",
                          textDecoration: "underline",
                        }}
                      >
                        View
                      </a>
                    </td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={wapitoken}
                        onChange={(e) => setWapitoken(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">
                      WhatsApp Group Id{" "}
                      <a
                        href="https://apiauto.in/whatsapp_export_participants"
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: "#0000ff",
                          fontSize: "11px",
                          textDecoration: "underline",
                        }}
                      >
                        View
                      </a>
                    </td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={whatsapp_groupid}
                        onChange={(e) => setWhatsappGroupid(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="ws-checkbox-row">
                      <label className="ws-checkbox-label">
                        <input
                          type="checkbox"
                          checked={senduserwa}
                          onChange={(e) => setSenduserwa(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        SENT RESPONSE WHATSAPP TO ALL LEAD FROM WEBSITE OR
                        CAMPAIGN
                      </label>
                      <a
                        href={`https://api.whatsapp.com/send?phone=91${whatsappnumber}&text=Test%20WhatsApp%20Message`}
                        target="_blank"
                        rel="noreferrer"
                        className="ws-action-link-right"
                      >
                        Send Test WhatsApp at {whatsappnumber}
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="ws-sub-checkboxes">
                      <label style={{ display: "block" }}>
                        <input
                          type="checkbox"
                          checked={presentin}
                          onChange={(e) => setPresentin(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        Sent remarks to all Staff at the time of Present In
                      </label>
                      <label style={{ display: "block" }}>
                        <input
                          type="checkbox"
                          checked={presentout}
                          onChange={(e) => setPresentout(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        Sent remarks to all Staff at the time of Present Out
                      </label>
                      <label style={{ display: "block" }}>
                        <input
                          type="checkbox"
                          checked={presentremark}
                          onChange={(e) => setPresentremark(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        Sent remarks to Staff at the time of Present Mark
                      </label>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="ws-checkbox-row">
                      <label className="ws-checkbox-label">
                        <input
                          type="checkbox"
                          checked={sendwagroup}
                          onChange={(e) => setSendwagroup(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        GET LEAD DETAILS AT WHATSAPP TEAM GROUP
                      </label>
                      <span
                        className="ws-action-link-right"
                        onClick={() =>
                          alert(
                            `Group testing message triggered for group: ${whatsapp_groupid}`,
                          )
                        }
                      >
                        Testing Group Message
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "wapi"}
                >
                  <Pencil size={13} />
                  {submittingSection === "wapi" ? "Updating..." : "Update"}
                </button>
              </div>
            </form>

            {/* 3. Official WhatsApp API */}
            <div className="ws-section-title">OFFICIAL WHATSAPP API</div>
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
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">Auth Token</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={authtoken}
                        onChange={(e) => setAuthtoken(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Phone Id</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={phoneid}
                        onChange={(e) => setPhoneid(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Business Id</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={businessid}
                        onChange={(e) => setBusinessid(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">App Id</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={appid}
                        onChange={(e) => setAppid(e.target.value)}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "owapi"}
                >
                  <Pencil size={13} />
                  {submittingSection === "owapi"
                    ? "Updating..."
                    : "Update Auth Token"}
                </button>
              </div>
            </form>

            {/* 4. SMTP Email Settings */}
            <div className="ws-section-title">SMTP EMAIL SETTINGS</div>
            <div className="ws-info-box">
              If you are using your own domain or any third party email, you can
              configure SMTP settings in your Lead Management System to send
              system emails like password recovery, lead alerts, and
              confirmation messages directly. For SMTP integration support, feel
              free to contact us at{" "}
              {supportnumber ? <b>{supportnumber}</b> : ""}.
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
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">SMTP Host</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={smtphost}
                        onChange={(e) => setSmtphost(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">SMTP Port</td>
                    <td>
                      <input
                        type="number"
                        className="ws-input"
                        value={smtpport}
                        onChange={(e) => setSmtpport(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">SMTP Username</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={smtpusername}
                        onChange={(e) => setSmtpusername(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">SMTP Password</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={smtppassword}
                        onChange={(e) => setSmtppassword(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Email From</td>
                    <td>
                      <input
                        type="email"
                        className="ws-input"
                        value={smtpfrom}
                        onChange={(e) => setSmtpfrom(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="ws-checkbox-row">
                      <label className="ws-checkbox-label">
                        <input
                          type="checkbox"
                          checked={senduseremail}
                          onChange={(e) => setSenduseremail(e.target.checked)}
                          style={{ marginRight: "6px" }}
                        />
                        SENT EMAIL TO ALL LEAD FROM WEBSITE OR CAMPAIGN
                      </label>
                      <a
                        href={`mailto:${adminemail}?subject=Test%20Email&body=Test%20SMTP%20Settings`}
                        className="ws-action-link-right"
                      >
                        Send Test Email at {adminemail}
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "smtp"}
                >
                  <Pencil size={13} />
                  {submittingSection === "smtp"
                    ? "Updating..."
                    : "Update SMTP Details"}
                </button>
              </div>
            </form>
          </div>

          {/* ================= RIGHT COLUMN ================= */}
          <div className="ws-right-column">
            {/* 1. Social Media Profile */}
            <div className="ws-section-title">SOCIAL MEDIA PROFILE</div>
            <div className="ws-info-box">
              To display Social Media Links on your Lead Page i.e.
              https://technologyxtend.com/lead/0/0/0, Update required Entry.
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
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">Facebook Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={facebook}
                        onChange={(e) => setFacebook(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Instagram Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Twitter Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={twitter}
                        onChange={(e) => setTwitter(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Linkdin Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={linkdin}
                        onChange={(e) => setLinkdin(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Pinterest Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={pintrest}
                        onChange={(e) => setPintrest(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Youtube Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={youtube}
                        onChange={(e) => setYoutube(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="ws-label-col">Telegram Link</td>
                    <td>
                      <input
                        type="text"
                        className="ws-input"
                        value={telegram}
                        onChange={(e) => setTelegram(e.target.value)}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "social"}
                >
                  <Pencil size={13} />
                  {submittingSection === "social" ? "Updating..." : "Update"}
                </button>
              </div>
            </form>

            {/* 2. Panel PopUp Notification Status */}
            <div className="ws-section-title">
              Panel PopUp Notification Status
            </div>
            <div className="ws-info-box">
              If you want to display a message to your staff when they log into
              their panel, simply set the status to "Display" and enter your
              message in the notification details. The message will
              automatically appear on the Dashboard of each staff member as soon
              as they log in.
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdate("panelnote", { supernotification, remarks });
              }}
            >
              <table className="ws-table-form">
                <tbody>
                  <tr>
                    <td className="ws-label-col">Status</td>
                    <td>
                      <div style={{ width: "96%" }}>
                        <Select
                          value={{
                            value: String(supernotification),
                            label:
                              String(supernotification) === "1"
                                ? "Display"
                                : "Hide",
                          }}
                          onChange={(opt) => {
                            if (opt) setSupernotification(opt.value);
                          }}
                          options={[
                            { value: "1", label: "Display" },
                            { value: "0", label: "Hide" },
                          ]}
                          styles={filterSingleSelectStyles}
                          menuPortalTarget={
                            typeof document !== "undefined"
                              ? document.body
                              : undefined
                          }
                          isSearchable={false}
                        />
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="ws-label-col"
                      style={{ verticalAlign: "top", paddingTop: "8px" }}
                    >
                      Notification Details
                    </td>
                    <td>
                      <textarea
                        className="ws-textarea"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ws-btn-center-wrapper">
                <button
                  type="submit"
                  className="ws-btn-update"
                  disabled={submittingSection === "panelnote"}
                >
                  <Pencil size={13} />
                  {submittingSection === "panelnote" ? "Updating..." : "Update"}
                </button>
              </div>
            </form>

            {/* 3. Main Images */}
            <div className="ws-section-title">MAIN IMAGES</div>

            {/* Favicon */}
            <div className="ws-image-row">
              <div className="ws-image-label">
                Favicon Icon (25 x 25px)
                <a
                  href="#remove"
                  onClick={(e) => {
                    e.preventDefault();
                    handleMakeDefault("favicon");
                  }}
                >
                  Make default
                </a>
              </div>
              <div
                className="ws-image-box"
                style={{ width: "100px", height: "55px" }}
              >
                {favicon ? (
                  <img src={favicon} alt="Favicon" />
                ) : (
                  <span>Click for Image</span>
                )}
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

            {/* Default PIC */}
            <div className="ws-image-row">
              <div className="ws-image-label">
                Default PIC (150 x 150px)
                <a
                  href="#remove"
                  onClick={(e) => {
                    e.preventDefault();
                    handleMakeDefault("defaultpic");
                  }}
                >
                  Make default
                </a>
              </div>
              <div
                className="ws-image-box"
                style={{ width: "154px", height: "110px" }}
              >
                {defaultpic ? (
                  <img src={defaultpic} alt="Default Profile Pic" />
                ) : (
                  <span>Click for Image</span>
                )}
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
            <div className="ws-image-row">
              <div className="ws-image-label">
                Header Logo (275 x 50px)
                <a
                  href="#remove"
                  onClick={(e) => {
                    e.preventDefault();
                    handleMakeDefault("logo");
                  }}
                >
                  Make default
                </a>
              </div>
              <div
                className="ws-image-box"
                style={{ width: "275px", height: "54px" }}
              >
                {logo ? (
                  <img src={logo} alt="Header Logo" />
                ) : (
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: "bold",
                      color: "#999",
                    }}
                  >
                    PAHAL DESIGN LMS
                    <br />
                    <small style={{ fontWeight: "normal" }}>
                      Click for Image
                    </small>
                  </span>
                )}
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
      )}

      {/* QR Code Setup Modal */}
      {showQrModal && (
        <div className="ws-modal-overlay" onClick={() => setShowQrModal(false)}>
          <div className="ws-modal-box" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "15px",
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: "16px",
                  color: "#006cd9",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <QrCode size={18} /> WhatsApp QR Code Setup
              </h3>
              <button
                onClick={() => setShowQrModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#666",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                padding: "10px",
                background: "#f8f9fa",
                border: "1px solid #ddd",
                borderRadius: "4px",
                marginBottom: "15px",
              }}
            >
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "bold",
                  marginBottom: "8px",
                  color: "#222",
                }}
              >
                Scan this QR Code from your WhatsApp
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  margin: "12px 0",
                }}
              >
                {/* Styled authentic QR placeholder */}
                <div
                  style={{
                    background: "#ffffff",
                    padding: "12px",
                    border: "2px solid #333",
                    borderRadius: "8px",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                  }}
                >
                  <svg
                    width="180"
                    height="180"
                    viewBox="0 0 100 100"
                    fill="#000"
                  >
                    <rect width="100" height="100" fill="#fff" />
                    {/* Corner 1 */}
                    <rect x="5" y="5" width="26" height="26" fill="#000" />
                    <rect x="8" y="8" width="20" height="20" fill="#fff" />
                    <rect x="12" y="12" width="12" height="12" fill="#000" />
                    {/* Corner 2 */}
                    <rect x="69" y="5" width="26" height="26" fill="#000" />
                    <rect x="72" y="8" width="20" height="20" fill="#fff" />
                    <rect x="76" y="12" width="12" height="12" fill="#000" />
                    {/* Corner 3 */}
                    <rect x="5" y="69" width="26" height="26" fill="#000" />
                    <rect x="8" y="72" width="20" height="20" fill="#fff" />
                    <rect x="12" y="76" width="12" height="12" fill="#000" />
                    {/* QR Pattern dots */}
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
              </div>
              <div
                style={{ fontSize: "11.5px", color: "#555", lineHeight: "1.5" }}
              >
                1. Open WhatsApp on your phone.
                <br />
                2. Tap <b>Settings</b> or <b>3 dots</b> &gt;{" "}
                <b>Linked Devices</b>.<br />
                3. Point your camera at this QR code to connect instance ID:{" "}
                <b>{wapiinstanceid || "Pending"}</b>.
              </div>
            </div>

            <button
              type="button"
              className="ws-btn-update"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => setShowQrModal(false)}
            >
              Close
            </button>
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
