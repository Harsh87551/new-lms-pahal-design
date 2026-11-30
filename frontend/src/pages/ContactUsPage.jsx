import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Upload, MoreVertical, RefreshCw, X, Save, ExternalLink, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker, { getTodayFormatted } from "../components/common/CustomDatePicker";
import CollegeAllotmentModal from "../components/common/CollegeAllotmentModal";
import { crmAPI } from "../services/api";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select, { components, } from "react-select";
import { drawerSelectStyles } from "../components/common/ReactSelectStyles";
import "./ContactUsPage.css";
import "./LeadManagerPage.css";
const CheckboxOption = (props) => {
    return (<components.Option {...props}>
      <div style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            width: "100%",
            cursor: "pointer",
            userSelect: "none",
        }}>
        <input type="checkbox" checked={props.isSelected} onChange={() => { }} style={{
            cursor: "pointer",
            width: "14px",
            height: "14px",
            accentColor: "#2563eb",
            margin: 0,
            flexShrink: 0,
            pointerEvents: "none",
        }}/>
        <span style={{
            fontSize: "12px",
            color: props.isSelected ? "#1e293b" : "#475569",
            fontWeight: props.isSelected ? 600 : 400,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
        }}>
          {props.label}
        </span>
      </div>
    </components.Option>);
};
const CommaValueContainer = ({ children, ...props }) => {
    const selected = props.getValue();
    const hasValue = selected && selected.length > 0;
    const isTyping = Boolean(props.selectProps.inputValue);
    return (<components.ValueContainer {...props}>
      {hasValue && !isTyping && (<div style={{
                position: "absolute",
                left: "8px",
                right: "4px",
                top: 0,
                bottom: 0,
                display: "flex",
                alignItems: "center",
                overflow: "hidden",
                pointerEvents: "none",
                userSelect: "none",
            }} title={selected.map((s) => s.label).join(", ")}>
          <span style={{
                fontSize: "12px",
                color: "#334155",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                width: "100%",
            }}>
            {selected.map((s) => s.label).join(", ")}
          </span>
        </div>)}
      {children}
    </components.ValueContainer>);
};
const filterMultiSelectStyles = {
    container: (base) => ({
        ...base,
        width: "100%",
        position: "relative",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "34px",
        height: "34px",
        borderRadius: "6px",
        borderColor: state.isFocused ? "#3182ce" : "#cbd5e1",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(49, 130, 206, 0.2)" : "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
        cursor: "pointer",
        flexWrap: "nowrap",
        transition: "border-color 0.15s ease, box-shadow 0.15s ease",
        "&:hover": {
            borderColor: state.isFocused ? "#3182ce" : "#94a3b8",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        position: "relative",
        height: "32px",
        padding: "0 8px",
        display: "flex",
        alignItems: "center",
        flexWrap: "nowrap",
        overflow: "hidden",
    }),
    input: (base, state) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "12px",
        color: "#334155",
        caretColor: state.hasValue && !state.selectProps.inputValue ? "transparent" : "#334155",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#94a3b8",
        whiteSpace: "nowrap",
        margin: 0,
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "32px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "2px 6px",
        color: "#64748b",
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "2px 4px",
        color: "#94a3b8",
        cursor: "pointer",
        "&:hover": {
            color: "#ef4444",
        },
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        zIndex: 99999,
        fontSize: "12px",
        borderRadius: "6px",
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e2e8f0",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "220px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "12px",
        padding: "6px 8px",
        borderRadius: "4px",
        margin: "1px 0",
        backgroundColor: state.isSelected
            ? "#eff6ff"
            : state.isFocused
                ? "#f8fafc"
                : "transparent",
        color: "#1e293b",
        cursor: "pointer",
        "&:active": {
            backgroundColor: "#dbeafe",
        },
    }),
};
const quickAssignSelectStyles = {
    container: (base) => ({
        ...base,
        width: "260px",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "28px",
        height: "28px",
        borderRadius: "3px",
        borderColor: state.isFocused ? "#3182ce" : "#cbd5e1",
        boxShadow: "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
    }),
    valueContainer: (base) => ({
        ...base,
        height: "26px",
        padding: "0 6px",
    }),
    input: (base) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "12px",
        color: "#334155",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#334155",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#94a3b8",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "26px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "1px 4px",
        color: "#64748b",
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "1px 4px",
        color: "#94a3b8",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: "12px",
        zIndex: 99999,
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "12px",
        padding: "5px 8px",
        backgroundColor: state.isSelected ? "#0284c7" : state.isFocused ? "#f0f9ff" : "transparent",
        color: state.isSelected ? "#ffffff" : "#333",
        cursor: "pointer",
    }),
};
const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${day}-${month}-${year}`;
};
const ContactUsPage = () => {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [total, setTotal] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    const [selectedCounselor, setSelectedCounselor] = useState("");
    // Action Dropdowns & Modals
    const [activeActionDropdown, setActiveActionDropdown] = useState(null);
    const [showStageModal, setShowStageModal] = useState(false);
    const [stageModalLead, setStageModalLead] = useState(null);
    const [quickStage, setQuickStage] = useState("");
    const [quickSubStage, setQuickSubStage] = useState("");
    const [stageOwner, setStageOwner] = useState("");
    const [stageFollowup1, setStageFollowup1] = useState("");
    const [stageFollowup2, setStageFollowup2] = useState("");
    const [stageNote, setStageNote] = useState("");
    const [showReassignModal, setShowReassignModal] = useState(false);
    const [reassignModalLead, setReassignModalLead] = useState(null);
    const [quickOwner, setQuickOwner] = useState("");
    const [reassignNote, setReassignNote] = useState("");
    // Drawers & Modals
    const [showAddDrawer, setShowAddDrawer] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [editingLead, setEditingLead] = useState(null);
    // Metadata dropdowns
    const [coursesList, setCoursesList] = useState([]);
    const [centresList, setCentresList] = useState([]);
    const [sourcesList, setSourcesList] = useState([]);
    const [stagesList, setStagesList] = useState([]);
    const [subStagesList, setSubStagesList] = useState([]);
    const [ownersList, setOwnersList] = useState([]);
    const navigate = useNavigate();
    const [popupInfo, setPopupInfo] = useState(null);
    const [availableColleges, setAvailableColleges] = useState([
        { id: 21, name: "Nalanda College" },
        { id: 22, name: "The Design Village Noida" },
        { id: 23, name: "World University of Design" },
        { id: 24, name: "FLAME University" },
        { id: 25, name: "KRMU, Gurugram" },
    ]);
    const [editingCollegeLead, setEditingCollegeLead] = useState(null);
    // Filter Bar state
    const [startDate, setStartDate] = useState("01-01-2025");
    const [endDate, setEndDate] = useState(getTodayFormatted());
    // Filter Dropdown selections (multi-select arrays)
    const [selectedLeadStatuses, setSelectedLeadStatuses] = useState([]);
    const [selectedAssignIds, setSelectedAssignIds] = useState([]);
    const [selectedSources, setSelectedSources] = useState([]);
    const [selectedCampaigns, setSelectedCampaigns] = useState(["contact-us"]);
    // Form State
    const [formName, setFormName] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formContact, setFormContact] = useState("");
    const [formAltContact, setFormAltContact] = useState("");
    const [formCity, setFormCity] = useState("");
    const [formState, setFormState] = useState("");
    const [formUtmSource, setFormUtmSource] = useState("");
    const [formUtmCampaign, setFormUtmCampaign] = useState("contact-us");
    const [formLeadStatus, setFormLeadStatus] = useState("Untouched");
    const [formLeadSubStage, setFormLeadSubStage] = useState("");
    const [formVerified, setFormVerified] = useState("0");
    const [formCourse, setFormCourse] = useState("");
    const [formCentre, setFormCentre] = useState("");
    const [formOwner, setFormOwner] = useState("");
    const [formGrade, setFormGrade] = useState("");
    const [formLocationPref, setFormLocationPref] = useState("");
    const [formCoursePrep, setFormCoursePrep] = useState("");
    const [formPreparingFor, setFormPreparingFor] = useState("");
    const [formFeeBudget, setFormFeeBudget] = useState("");
    const [formLocation, setFormLocation] = useState("");
    const [formRemarks, setFormRemarks] = useState("");
    const dropdownRef = useRef(null);
    useEffect(() => {
        fetchMetadata();
        fetchLeads();
    }, [page]);
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setActiveActionDropdown(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);
    const fetchMetadata = async () => {
        try {
            const [settRes, userRes] = await Promise.allSettled([
                crmAPI.getOperationalSettings(),
                crmAPI.getUserAccess(),
            ]);
            if (settRes.status === "fulfilled" && settRes.value.data?.success) {
                const d = settRes.value.data;
                if (Array.isArray(d.courses) && d.courses.length > 0) {
                    setCoursesList(d.courses.map((c) => c.coursename || c.name).filter(Boolean));
                }
                if (Array.isArray(d.branches) && d.branches.length > 0) {
                    setCentresList(d.branches.map((b) => b.branchname || b.name).filter(Boolean));
                }
                if (Array.isArray(d.sources) && d.sources.length > 0) {
                    setSourcesList(d.sources.map((s) => s.source || s.name).filter(Boolean));
                }
                if (Array.isArray(d.statuses) && d.statuses.length > 0) {
                    const mainStages = d.statuses
                        .filter((s) => Number(s.substage) === 0)
                        .map((s) => s.leadstatus);
                    const subStages = d.statuses
                        .filter((s) => Number(s.substage) === 1)
                        .map((s) => s.leadstatus);
                    if (mainStages.length > 0)
                        setStagesList(Array.from(new Set(mainStages)));
                    if (subStages.length > 0)
                        setSubStagesList(Array.from(new Set(subStages)));
                }
            }
            if (userRes.status === "fulfilled" && userRes.value.data?.success) {
                const u = userRes.value.data.users || [];
                if (u.length > 0) {
                    setOwnersList(u.map((item) => item.name || item.username).filter(Boolean));
                }
            }
        }
        catch (err) {
            console.error("Error loading dynamic metadata:", err);
        }
    };
    const defaultStages = ["Untouched", "Fresh Lead", "Cold", "Warm", "Hot", "Closed"];
    const allStages = Array.from(new Set([...stagesList, ...defaultStages]));
    const filterStageOptions = allStages.map((st) => ({ value: st, label: st }));
    const filterOwnerOptions = ownersList.map((ow) => ({ value: ow, label: ow }));
    const defaultSources = ["Website", "JustDial", "Sulekha", "Facebook", "Google", "Walk-in"];
    const allSources = Array.from(new Set([...sourcesList, ...defaultSources]));
    const filterSourceOptions = allSources.map((s) => ({ value: s, label: s }));
    const filterCampaignOptions = [
        { value: "contact-us", label: "Contact Us" },
        { value: "scholarship-test", label: "Scholarship Test" },
        { value: "work-with-us", label: "Work With Us" },
        { value: "interest-form", label: "Interested in Form" },
        { value: "partner-with-us", label: "Partner With Us" },
    ];
    const quickOwnerOptions = [
        { value: "", label: "Select Counselor" },
        ...ownersList.map((ow) => ({ value: ow, label: ow })),
    ];
    const fetchLeads = async () => {
        setLoading(true);
        try {
            let isoStartDate = startDate;
            if (startDate.includes("-") && startDate.split("-")[0].length === 2) {
                const [d, m, y] = startDate.split("-");
                isoStartDate = `${y}-${m}-${d}`;
            }
            let isoEndDate = endDate;
            if (endDate.includes("-") && endDate.split("-")[0].length === 2) {
                const [d, m, y] = endDate.split("-");
                isoEndDate = `${y}-${m}-${d}`;
            }
            const res = await crmAPI.getLeadsManager({
                page,
                limit: pageSize,
                startDate: isoStartDate || undefined,
                endDate: isoEndDate || undefined,
                leadStage: selectedLeadStatuses.length > 0 ? selectedLeadStatuses.join(",") : undefined,
                owner: selectedAssignIds.length > 0 ? selectedAssignIds.join(",") : undefined,
                source: selectedSources.length > 0 ? selectedSources.join(",") : undefined,
                campaign: selectedCampaigns.length > 0 ? selectedCampaigns.join(",") : undefined,
            });
            if (res.data?.success) {
                setLeads(res.data.leads || []);
                setTotal(res.data.total || 0);
                if (Array.isArray(res.data.colleges) && res.data.colleges.length > 0) {
                    setAvailableColleges(res.data.colleges.map((c) => ({ id: c.id, name: c.name })));
                }
            }
        }
        catch (err) {
            console.error("Error fetching contact-us leads:", err);
        }
        finally {
            setLoading(false);
        }
    };
    const handleApplyFilters = (e) => {
        if (e)
            e.preventDefault();
        setPage(1);
        fetchLeads();
    };
    const toggleSelectAll = () => {
        if (selectedIds.length === leads.length) {
            setSelectedIds([]);
        }
        else {
            setSelectedIds(leads.map((l) => l.ID));
        }
    };
    const toggleSelect = (id) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter((i) => i !== id));
        }
        else {
            setSelectedIds([...selectedIds, id]);
        }
    };
    const handleAssignCounselor = async () => {
        if (selectedIds.length === 0) {
            alert("Please select at least one lead to reassign.");
            return;
        }
        if (!selectedCounselor) {
            alert("Please select a counselor/owner to assign to.");
            return;
        }
        try {
            const res = await crmAPI.bulkLeads(selectedIds, "Assign", selectedCounselor);
            if (res.data?.success) {
                alert(`Successfully reassigned ${selectedIds.length} lead(s) to ${selectedCounselor}`);
                setSelectedIds([]);
                setSelectedCounselor("");
                fetchLeads();
            }
            else {
                alert(res.data?.message || "Failed to reassign leads");
            }
        }
        catch (err) {
            console.error("Error reassigning leads:", err);
            alert(err.response?.data?.message || "Error reassigning leads");
        }
    };
    const openAddDrawer = () => {
        setEditingLead(null);
        setFormName("");
        setFormEmail("");
        setFormContact("");
        setFormAltContact("");
        setFormCity("");
        setFormState("");
        setFormUtmSource("");
        setFormUtmCampaign("contact-us");
        setFormLeadStatus("Untouched");
        setFormLeadSubStage("");
        setFormVerified("0");
        setFormCourse("");
        setFormCentre("");
        setFormOwner("");
        setFormGrade("");
        setFormLocationPref("");
        setFormCoursePrep("");
        setFormPreparingFor("");
        setFormFeeBudget("");
        setFormLocation("");
        setFormRemarks("");
        setShowAddDrawer(true);
    };
    const openEditDrawer = (lead) => {
        setEditingLead(lead);
        setFormName(lead.name || "");
        setFormEmail(lead.email || "");
        setFormContact(lead.contact || "");
        setFormAltContact(lead.acontact || "");
        setFormCity(lead.city || "");
        setFormState(lead.state || "");
        setFormUtmSource(lead.utm_source || "");
        setFormUtmCampaign(lead.utm_campaign || "contact-us");
        setFormLeadStatus(lead.leadstatus || "Untouched");
        setFormLeadSubStage(lead.leadsubstage || "");
        setFormVerified(String(lead.verified || 0));
        setFormCourse(lead.course || "");
        setFormCentre(lead.centre || "");
        setFormOwner(lead.owner || "");
        setFormGrade(lead.grade || "");
        setFormLocationPref(lead.location_preference || "");
        setFormCoursePrep(lead.course_preparation || "");
        setFormPreparingFor(lead.preparing_for || "");
        setFormFeeBudget(lead.fee_budget || "");
        setFormLocation(lead.location || "");
        setFormRemarks(lead.remarks || "");
        setShowAddDrawer(true);
        setActiveActionDropdown(null);
    };
    const handleSaveLead = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                name: formName,
                email: formEmail,
                contact: formContact,
                acontact: formAltContact,
                city: formCity,
                state: formState,
                utm_source: formUtmSource,
                utm_campaign: formUtmCampaign || "contact-us",
                leadstatus: formLeadStatus,
                leadsubstage: formLeadSubStage,
                verified: parseInt(formVerified, 10) || 0,
                course: formCourse,
                centre: formCentre,
                owner: formOwner,
                grade: formGrade,
                location_preference: formLocationPref,
                course_preparation: formCoursePrep,
                preparing_for: formPreparingFor,
                fee_budget: formFeeBudget,
                location: formLocation,
                remarks: formRemarks,
            };
            if (editingLead) {
                const res = await crmAPI.updateLead(editingLead.ID, payload);
                if (res.data?.success) {
                    alert("Lead updated successfully!");
                    setShowAddDrawer(false);
                    fetchLeads();
                }
                else {
                    alert(res.data?.message || "Failed to update lead");
                }
            }
            else {
                const res = await crmAPI.createLead(payload);
                if (res.data?.success) {
                    alert("Lead created successfully!");
                    setShowAddDrawer(false);
                    fetchLeads();
                }
                else {
                    alert(res.data?.message || "Failed to create lead");
                }
            }
        }
        catch (err) {
            console.error("Error saving lead:", err);
            alert(err.response?.data?.message || "Error saving lead");
        }
    };
    const openChangeStageModal = (lead) => {
        setStageModalLead(lead);
        setQuickStage(lead.leadstatus || "Untouched");
        setQuickSubStage(lead.leadsubstage || "");
        setStageOwner(lead.owner || "");
        setStageFollowup1("");
        setStageFollowup2("");
        setStageNote("");
        setShowStageModal(true);
        setActiveActionDropdown(null);
    };
    const handleSaveStageModal = async () => {
        if (!stageModalLead)
            return;
        try {
            const res = await crmAPI.updateLead(stageModalLead.ID, {
                ...stageModalLead,
                leadstatus: quickStage,
                leadsubstage: quickSubStage,
                owner: stageOwner,
                remarks: stageNote
                    ? `${stageModalLead.remarks || ""}\n[Stage Update]: ${stageNote}`
                    : stageModalLead.remarks,
            });
            if (res.data?.success) {
                alert("Lead stage updated successfully!");
                setShowStageModal(false);
                fetchLeads();
            }
            else {
                alert(res.data?.message || "Failed to update lead stage");
            }
        }
        catch (err) {
            console.error("Error updating stage:", err);
            alert(err.response?.data?.message || "Error updating lead stage");
        }
    };
    const openReassignModal = (lead) => {
        setReassignModalLead(lead);
        setQuickOwner(lead.owner || "");
        setReassignNote("");
        setShowReassignModal(true);
        setActiveActionDropdown(null);
    };
    const handleSaveReassignModal = async () => {
        if (!reassignModalLead)
            return;
        try {
            const res = await crmAPI.updateLead(reassignModalLead.ID, {
                ...reassignModalLead,
                owner: quickOwner,
                remarks: reassignNote
                    ? `${reassignModalLead.remarks || ""}\n[Reassigned to ${quickOwner}]: ${reassignNote}`
                    : reassignModalLead.remarks,
            });
            if (res.data?.success) {
                alert("Lead reassigned successfully!");
                setShowReassignModal(false);
                fetchLeads();
            }
            else {
                alert(res.data?.message || "Failed to reassign lead");
            }
        }
        catch (err) {
            console.error("Error reassigning lead:", err);
            alert(err.response?.data?.message || "Error reassigning lead");
        }
    };
    const handleExportData = () => {
        let csv = "ID,Name,Email,Contact,City,State,UTM Source,Campaign,Status,SubStage,Course,Centre,Owner,Created On\n";
        leads.forEach((l) => {
            csv += `"${l.ID}","${l.name || ""}","${l.email || ""}","${l.contact || ""}","${l.city || ""}","${l.state || ""}","${l.utm_source || ""}","${l.utm_campaign || ""}","${l.leadstatus || ""}","${l.leadsubstage || ""}","${l.course || ""}","${l.centre || ""}","${l.owner || ""}","${l.createdon || ""}"\n`;
        });
        const blob = new Blob([csv], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.setAttribute("hidden", "");
        a.setAttribute("href", url);
        a.setAttribute("download", `contact_us_leads_${getTodayString()}.csv`);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const renderPaginationButtons = () => {
        if (totalPages <= 1)
            return null;
        const pages = [];
        for (let i = 1; i <= totalPages; i++) {
            pages.push(i);
        }
        return (<div className="cu-pagination" style={{ display: 'flex', gap: '5px' }}>
        <button type="button" className="cu-page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} title="Previous Page" style={{ padding: '2px 8px', border: '1px solid #ccc', background: '#fff', cursor: page <= 1 ? 'not-allowed' : 'pointer' }}>
          &laquo;
        </button>
        {pages.map((p) => (<button key={p} type="button" className={`cu-page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)} style={{ padding: '2px 8px', border: '1px solid #ccc', background: p === page ? '#007bff' : '#fff', color: p === page ? '#fff' : '#333', cursor: 'pointer' }}>
            {p}
          </button>))}
        <button type="button" className="cu-page-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)} title="Next Page" style={{ padding: '2px 8px', border: '1px solid #ccc', background: '#fff', cursor: page >= totalPages ? 'not-allowed' : 'pointer' }}>
          &raquo;
        </button>
      </div>);
    };
    return (<AdminLayout pageName="Contact Us Queries" onEmptyTable={() => fetchLeads()} onExportData={handleExportData}>
      <div className="cu-page-container">

        {/* Filter Card matching Lead Manager exact style */}
        <form onSubmit={handleApplyFilters} className="filter-card-exact">
          <div className="filter-grid-exact">
            {/* Start Date */}
            <div className="floating-field-exact" style={{ flex: "0 0 130px", minWidth: "120px" }}>
              <label>Start Date</label>
              <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="01-01-2025"/>
            </div>

            {/* End Date */}
            <div className="floating-field-exact" style={{ flex: "0 0 130px", minWidth: "120px" }}>
              <label>End Date</label>
              <CustomDatePicker value={endDate} onChange={setEndDate} placeholder={getTodayFormatted()}/>
            </div>

            {/* Lead Stage Dropdown */}
            <div className="floating-field-exact" style={{ flex: "1 1 200px", minWidth: "180px" }}>
              <label>Lead Stage</label>
              <Select isMulti closeMenuOnSelect={false} hideSelectedOptions={false} isClearable classNamePrefix="filter-select" options={filterStageOptions} value={filterStageOptions.filter((opt) => selectedLeadStatuses.includes(opt.value))} onChange={(selectedOptions) => {
            setSelectedLeadStatuses(selectedOptions.map((opt) => opt.value));
        }} placeholder="Search..." components={{
            Option: CheckboxOption,
            ValueContainer: CommaValueContainer,
            MultiValue: () => null,
        }} styles={filterMultiSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            {/* Lead Owner / Teams Dropdown */}
            <div className="floating-field-exact" style={{ flex: "1 1 200px", minWidth: "180px" }}>
              <label>Lead Owner/ Teams</label>
              <Select isMulti closeMenuOnSelect={false} hideSelectedOptions={false} isClearable classNamePrefix="filter-select" options={filterOwnerOptions} value={filterOwnerOptions.filter((opt) => selectedAssignIds.includes(opt.value))} onChange={(selectedOptions) => {
            setSelectedAssignIds(selectedOptions.map((opt) => opt.value));
        }} placeholder="Search..." components={{
            Option: CheckboxOption,
            ValueContainer: CommaValueContainer,
            MultiValue: () => null,
        }} styles={filterMultiSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            {/* Campaign Source Dropdown */}
            <div className="floating-field-exact" style={{ flex: "1 1 200px", minWidth: "180px" }}>
              <label>Campaign Source</label>
              <Select isMulti closeMenuOnSelect={false} hideSelectedOptions={false} isClearable classNamePrefix="filter-select" options={filterSourceOptions} value={filterSourceOptions.filter((opt) => selectedSources.includes(opt.value))} onChange={(selectedOptions) => {
            setSelectedSources(selectedOptions.map((opt) => opt.value));
        }} placeholder="Search..." components={{
            Option: CheckboxOption,
            ValueContainer: CommaValueContainer,
            MultiValue: () => null,
        }} styles={filterMultiSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            {/* Query For Dropdown */}
            <div className="floating-field-exact" style={{ flex: "1 1 200px", minWidth: "180px" }}>
              <label>Query For</label>
              <Select isMulti closeMenuOnSelect={false} hideSelectedOptions={false} isClearable classNamePrefix="filter-select" options={filterCampaignOptions} value={filterCampaignOptions.filter((opt) => selectedCampaigns.includes(opt.value))} onChange={(selectedOptions) => {
            setSelectedCampaigns(selectedOptions.map((opt) => opt.value));
        }} placeholder="Search..." components={{
            Option: CheckboxOption,
            ValueContainer: CommaValueContainer,
            MultiValue: () => null,
        }} styles={filterMultiSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            {/* Apply Button */}
            <button type="submit" className="btn-apply-exact" style={{ flex: "0 0 auto", minWidth: "80px" }}>
              Apply
            </button>
          </div>
        </form>

        {/* Sub Toolbar: Left All Records, Center Pagination, Right + Add & IMPORT */}
        <div className="toolbar-row-exact" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "nowrap", gap: "10px", marginBottom: "10px" }}>
          <div className="toolbar-left-exact" style={{ display: "flex", alignItems: "center", minHeight: "32px", flexShrink: 0 }}>
            <div>
              <span className="all-records-text" style={{ fontWeight: 700, fontSize: "13px" }}>All Records :</span>{" "}
              <span className="all-records-count" style={{ fontWeight: 600, fontSize: "13px" }}>{total}</span>
            </div>
          </div>

          <div className="toolbar-center-exact" style={{ overflowX: "auto" }}>
            {renderPaginationButtons()}
          </div>

          <div className="toolbar-right-exact" style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
            <button type="button" className="btn-add-exact" onClick={openAddDrawer} title="Add New Lead">
              <Plus size={14}/> Add
            </button>
            <button type="button" className="btn-import-exact" onClick={() => setShowImportModal(true)} title="Import Data">
              <Upload size={14}/> IMPORT
            </button>
          </div>
        </div>

        {/* Counselor Assign Row (Left) & Bulk Action Buttons (Right) */}
        <div style={{ padding: "4px 0 10px 0", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span>Assigned Counselor : </span>
            <Select classNamePrefix="lead-assign-select" options={quickOwnerOptions} value={quickOwnerOptions.find((opt) => opt.value === String(selectedCounselor)) || quickOwnerOptions[0]} onChange={(opt) => setSelectedCounselor(opt ? opt.value : "")} isSearchable placeholder="Select" styles={quickAssignSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            <button type="button" className="btn-cu-assign" onClick={handleAssignCounselor} style={{ height: "28px", cursor: "pointer", padding: "0 12px", borderRadius: "3px", border: "1px solid #ccc", background: "#f5f5f5", color: "#333" }}>
              Assigned
            </button>
          </div>

          {selectedIds.length > 0 && (
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginLeft: "auto" }}>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                {selectedIds.length} Selected:
              </span>
              <button type="button" onClick={async () => {
                const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} lead(s)?`, {
                  title: "Confirm Delete",
                  confirmButtonText: "Yes, Delete",
                  isDanger: true,
                });
                if (confirmed) {
                  try {
                    await crmAPI.bulkLeads(selectedIds, "Delete");
                    showSuccess(`Deleted ${selectedIds.length} lead(s) successfully.`);
                    setSelectedIds([]);
                    fetchLeads();
                  }
                  catch (err) {
                    showError(err.response?.data?.message || "Failed to delete leads.");
                  }
                }
              }} style={{ background: "#FF0000", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FFFFFF", fontWeight: 500, borderRadius: "3px", fontSize: "12px" }}>
                Delete
              </button>
              <button type="button" onClick={async () => {
                const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} lead(s) as Active?`, {
                  title: "Confirm Activation",
                  confirmButtonText: "Yes, Mark Active",
                  isDanger: false,
                });
                if (confirmed) {
                  try {
                    await crmAPI.bulkLeads(selectedIds, "Active");
                    showSuccess(`Marked ${selectedIds.length} lead(s) as Active.`);
                    setSelectedIds([]);
                    fetchLeads();
                  }
                  catch (err) {
                    showError(err.response?.data?.message || "Failed to update status.");
                  }
                }
              }} style={{ background: "#FFF", border: "1px solid #009966", cursor: "pointer", padding: "4px 12px", color: "#009966", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#009966", display: "inline-block" }}></span> Active
              </button>
              <button type="button" onClick={async () => {
                const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} lead(s) as Inactive?`, {
                  title: "Confirm Deactivation",
                  confirmButtonText: "Yes, Mark Inactive",
                  isDanger: true,
                });
                if (confirmed) {
                  try {
                    await crmAPI.bulkLeads(selectedIds, "Inactive");
                    showSuccess(`Marked ${selectedIds.length} lead(s) as Inactive.`);
                    setSelectedIds([]);
                    fetchLeads();
                  }
                  catch (err) {
                    showError(err.response?.data?.message || "Failed to update status.");
                  }
                }
              }} style={{ background: "#FFF", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FF0000", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#FF0000", display: "inline-block" }}></span> Inactive
              </button>
            </div>
          )}
        </div>

        {/* LMS-Style Status Legend Bar */}
        <div className="lead-table-header-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: "#f8fafc", border: "1px solid #d2d6de", borderBottom: "none", borderRadius: "4px 4px 0 0", marginTop: "10px" }}>
          <div className="cv-legend-container">
            <span className="cv-legend-title">STATUS:</span>
            <span className="cv-legend-item">
              <span className="cv-legend-dot cv-legend-dot-active" /> Touched
            </span>
            <span className="cv-legend-item">
              <span className="cv-legend-dot cv-legend-dot-disabled" /> Untouched
            </span>
          </div>
          <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
            Total: <b style={{ color: "#1e293b" }}>{total}</b> Leads
          </div>
        </div>

        {/* Main Table */}
        <div className="cu-table-card">
          {loading ? (<div style={{ padding: "40px", textAlign: "center", color: "#666" }}>
              <RefreshCw size={24} className="spin-icon" style={{ marginBottom: "8px" }}/>
              <div>Loading Contact Us Leads from MySQL...</div>
            </div>) : leads.length === 0 ? (<div style={{ padding: "40px", textAlign: "center", color: "#888" }}>
              No leads found matching selected filters.
            </div>) : (<table width="100%" border={0} cellPadding={0} cellSpacing={0} align="center" id="tblData" className="lead-table">
              <thead>
                <tr className="theader">
                  <td className="col-check" style={{ width: "44px", textAlign: "center", position: "relative" }}>
                    <input type="checkbox" id="selectall" className="cv-checkbox" title="Select All" style={{ cursor: "pointer" }} checked={leads.length > 0 && selectedIds.length === leads.length} onChange={toggleSelectAll}/>
                  </td>
                  <td className="col-sn" style={{ width: "45px", textAlign: "center" }}>SN</td>
                  <td className="col-name">Registered Name</td>
                  <td className="col-alloted"></td>
                  <td className="col-email">Registered Email</td>
                  <td className="col-mobile">Mobile No</td>
                  <td className="col-state">State</td>
                  <td className="col-city">City</td>
                  <td className="col-source">Source</td>
                  <td className="col-date">Created ON</td>
                  <td className="col-action">
                    <MoreVertical size={14}/>
                  </td>
                </tr>
              </thead>
              <tbody>
                {leads.map((row, idx) => {
                const isUntouched = (row.leadstatus || "Untouched").trim().toLowerCase() === "untouched" || String(row.status) === "0" || !row.status;
                const snNumber = total - (page - 1) * pageSize - idx;
                const hasResume = row.remarks && row.remarks.startsWith("http");
                return (<tr key={row.ID} className={`tcontent ${isUntouched ? "untouched" : "touched"}`}>
                      <td className="col-check" style={{ width: "44px", textAlign: "center", position: "relative" }}>
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isUntouched ? "#ef4444" : "#10b981",
                          }}
                          title={isUntouched ? "Status: Untouched" : "Status: Touched"}
                        />
                        <input type="checkbox" className="td cv-checkbox" checked={selectedIds.includes(row.ID)} onChange={() => toggleSelect(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>
                      <td className="col-sn" style={{ width: "45px", textAlign: "center" }}>
                        <b title={row.utm_campaign || ""}>{snNumber}</b>
                      </td>
                      <td className="col-name">
                        <a
                          className="lead-name-link"
                          onClick={() =>
                            navigate(`/lead_history?id=${row.ID}`, {
                              state: {
                                from: "/contact-us",
                                leadIds: leads.map((l) => l.ID),
                              },
                            })
                          }
                          title="Open Lead History & Report"
                        >
                          {row.name || "N/A"}
                        </a>
                        <span className="lead-stage-text">
                          {row.leadstatus || (isUntouched ? "Untouched" : "Touched")} {row.leadsubstage || ""}
                        </span>
                      </td>
                      <td className="col-alloted">
                        {(() => {
                          const allottedCount = (row.collegelist || "")
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean).length;
                          return (
                            <a
                              className="alloted-college-badge"
                              onClick={() => setEditingCollegeLead(row)}
                              title="Click to allot or update colleges for this lead"
                            >
                              {allottedCount > 0 ? `Alloted College (${allottedCount})` : "Alloted College"}
                            </a>
                          );
                        })()}
                      </td>
                      <td className="col-email">
                        {row.email || ""}
                      </td>
                      <td className="col-mobile">
                        <a href={row.contact ? `https://api.whatsapp.com/send?phone=91${row.contact.replace(/\D/g, '')}` : "#"} target="_blank" rel="noopener noreferrer" title="Send WhatsApp Message" style={{ textDecoration: "none" }}>
                          <i className="fa fa-whatsapp whatsapp-icon"></i>
                        </a>
                        <span>{row.contact || ""}</span>
                      </td>
                      <td className="col-state">
                        {row.state || ""}
                      </td>
                      <td className="col-city">
                        {row.city || ""}
                      </td>
                      <td className="col-source">
                        {row.utm_source || "Website"}
                      </td>
                      <td className="col-date">
                        {row.createdon || row.rd || "-"}
                      </td>
                      <td className="col-action">
                        <div className="dots-menu left" onClick={(e) => {
                        e.stopPropagation();
                        setActiveActionDropdown(activeActionDropdown === row.ID ? null : row.ID);
                    }}>
                          <MoreVertical size={14} style={{ cursor: "pointer" }}/>
                          {activeActionDropdown === row.ID && (<div className="dropdown-menu-actions">
                              <a onClick={() => navigate(`/lead_history?id=${row.ID}`, { state: { from: "/contact-us", leadIds: leads.map((l) => l.ID) } })}>
                                View Lead History
                              </a>
                              <a onClick={() => openEditDrawer(row)}>
                                Edit Lead
                              </a>
                              <a onClick={() => openChangeStageModal(row)}>
                                Change Lead Stage
                              </a>
                              <a onClick={() => openReassignModal(row)}>
                                Lead Re Assigned
                              </a>
                              {hasResume && (<a href={row.remarks} target="_blank" rel="noreferrer">
                                  <ExternalLink size={13} color="#00a65a" style={{ display: 'inline', marginRight: '4px' }}/> View Resume
                                </a>)}
                              <a className="text-danger" onClick={async () => {
                            const confirmed = await showConfirm("Are you sure you want to delete this lead?", {
                                title: "Confirm Delete",
                                confirmButtonText: "Yes, Delete",
                                isDanger: true,
                            });
                            if (confirmed) {
                                try {
                                    await crmAPI.deleteLead(row.ID);
                                    showSuccess("Lead deleted successfully!");
                                    fetchLeads();
                                }
                                catch (err) {
                                    showError("Error deleting lead");
                                }
                            }
                        }}>
                                Delete Lead
                              </a>
                            </div>)}
                        </div>
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>)}
        </div>
      </div>

      {/* Slide-in Drawer: Add / Edit Lead */}
      {showAddDrawer && (<div className="lead-drawer-overlay" onClick={() => setShowAddDrawer(false)}>
          <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lead-drawer-header">
              <h3>{editingLead ? "Edit Lead" : "Add New Lead"}</h3>
              <button className="lead-drawer-close" onClick={() => setShowAddDrawer(false)}>
                <X size={20}/>
              </button>
            </div>
            <div className="lead-drawer-body">
              <form onSubmit={handleSaveLead}>
                <div className="lead-form-grid-2">
                  <div className="lead-form-group">
                    <label>Full Name *</label>
                    <input type="text" className="lead-form-control" required value={formName} onChange={(e) => setFormName(e.target.value)}/>
                  </div>
                  <div className="lead-form-group">
                    <label>Contact Number *</label>
                    <input type="text" className="lead-form-control" required value={formContact} onChange={(e) => setFormContact(e.target.value)}/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>Alt Contact</label>
                    <input type="text" className="lead-form-control" value={formAltContact} onChange={(e) => setFormAltContact(e.target.value)}/>
                  </div>
                  <div className="lead-form-group">
                    <label>Email Address</label>
                    <input type="email" className="lead-form-control" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>City</label>
                    <input type="text" className="lead-form-control" value={formCity} onChange={(e) => setFormCity(e.target.value)}/>
                  </div>
                  <div className="lead-form-group">
                    <label>State</label>
                    <input type="text" className="lead-form-control" value={formState} onChange={(e) => setFormState(e.target.value)}/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>UTM Source</label>
                    <Select value={formUtmSource ? { value: formUtmSource, label: formUtmSource } : null} onChange={(opt) => setFormUtmSource(opt ? opt.value : "")} options={sourcesList.map((s) => ({ value: s, label: s }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Source" isClearable/>
                  </div>
                  <div className="lead-form-group">
                    <label>UTM Campaign</label>
                    <input type="text" className="lead-form-control" value={formUtmCampaign} onChange={(e) => setFormUtmCampaign(e.target.value)}/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>Course</label>
                    <Select value={formCourse ? { value: formCourse, label: formCourse } : null} onChange={(opt) => setFormCourse(opt ? opt.value : "")} options={coursesList.map((c) => ({ value: c, label: c }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Course" isClearable/>
                  </div>
                  <div className="lead-form-group">
                    <label>Centre</label>
                    <Select value={formCentre ? { value: formCentre, label: formCentre } : null} onChange={(opt) => setFormCentre(opt ? opt.value : "")} options={centresList.map((c) => ({ value: c, label: c }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Centre" isClearable/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>Lead Status / Stage</label>
                    <Select value={formLeadStatus ? { value: formLeadStatus, label: formLeadStatus } : null} onChange={(opt) => setFormLeadStatus(opt ? opt.value : "")} options={stagesList.map((stg) => ({ value: stg, label: stg }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Stage"/>
                  </div>
                  <div className="lead-form-group">
                    <label>Sub Stage</label>
                    <Select value={formLeadSubStage ? { value: formLeadSubStage, label: formLeadSubStage } : null} onChange={(opt) => setFormLeadSubStage(opt ? opt.value : "")} options={subStagesList.map((sub) => ({ value: sub, label: sub }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Sub-Stage" isClearable/>
                  </div>
                </div>

                <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                  <div className="lead-form-group">
                    <label>Assigned Owner</label>
                    <Select value={formOwner ? { value: formOwner, label: formOwner } : null} onChange={(opt) => setFormOwner(opt ? opt.value : "")} options={ownersList.map((o) => ({ value: o, label: o }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Owner" isClearable/>
                  </div>
                  <div className="lead-form-group">
                    <label>Grade / Class</label>
                    <input type="text" className="lead-form-control" value={formGrade} onChange={(e) => setFormGrade(e.target.value)}/>
                  </div>
                </div>

                <div className="lead-form-group" style={{ marginTop: "10px" }}>
                  <label>Remarks / Notes</label>
                  <textarea rows={3} className="lead-form-control" value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)}/>
                </div>

                <div className="lead-drawer-footer">
                  <button type="submit" className="btn-save-drawer">
                    <Save size={14} style={{ marginRight: "4px" }}/> {editingLead ? "Update Lead" : "Save Lead"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>)}

      {/* Slide-in Drawer: Change Lead Stage Modal */}
      {showStageModal && stageModalLead && (<div className="lead-drawer-overlay" onClick={() => setShowStageModal(false)}>
          <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lead-drawer-header">
              <h3>Change Lead Stage</h3>
              <button className="lead-drawer-close" onClick={() => setShowStageModal(false)}>
                <X size={20}/>
              </button>
            </div>
            <div className="lead-drawer-body">
              <div className="lead-form-grid-2">
                <div className="lead-form-group">
                  <label>Lead Stage *</label>
                  <Select value={quickStage ? { value: quickStage, label: quickStage } : null} onChange={(opt) => setQuickStage(opt ? opt.value : "")} options={stagesList.map((stg) => ({ value: stg, label: stg }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Stage"/>
                </div>

                <div className="lead-form-group">
                  <label>Lead Sub-Stage</label>
                  <Select value={quickSubStage ? { value: quickSubStage, label: quickSubStage } : null} onChange={(opt) => setQuickSubStage(opt ? opt.value : "")} options={subStagesList.map((sub) => ({ value: sub, label: sub }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="-- SELECT SUB STAGE --" isClearable/>
                </div>
              </div>

              <div className="lead-form-group" style={{ marginTop: "10px" }}>
                <label>Lead Owner</label>
                <Select value={stageOwner ? { value: stageOwner, label: stageOwner } : null} onChange={(opt) => setStageOwner(opt ? opt.value : "")} options={ownersList.map((own) => ({ value: own, label: own }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Owner" isClearable/>
              </div>

              <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                <div className="lead-form-group">
                  <label>Followup Date 1</label>
                  <input type="datetime-local" className="lead-form-control" value={stageFollowup1} onChange={(e) => setStageFollowup1(e.target.value)}/>
                </div>

                <div className="lead-form-group">
                  <label>Followup Date 2</label>
                  <input type="datetime-local" className="lead-form-control" value={stageFollowup2} onChange={(e) => setStageFollowup2(e.target.value)}/>
                </div>
              </div>

              <div className="lead-form-group" style={{ marginTop: "10px" }}>
                <label>Note / Remarks</label>
                <textarea rows={3} className="lead-form-control" value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="Add details about stage change..."/>
              </div>

              <div className="lead-drawer-footer">
                <button type="button" className="btn-save-drawer" onClick={handleSaveStageModal}>
                  <Save size={14} style={{ marginRight: "4px" }}/> Update Stage
                </button>
              </div>
            </div>
          </div>
        </div>)}

      {/* Slide-in Drawer: Reassign Lead Modal */}
      {showReassignModal && reassignModalLead && (<div className="lead-drawer-overlay" onClick={() => setShowReassignModal(false)}>
          <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lead-drawer-header">
              <h3>Lead Re Assigned</h3>
              <button className="lead-drawer-close" onClick={() => setShowReassignModal(false)}>
                <X size={20}/>
              </button>
            </div>
            <div className="lead-drawer-body">
              <div className="lead-form-group">
                <label>Lead Name</label>
                <input type="text" className="lead-form-control" readOnly value={reassignModalLead.name || "N/A"}/>
              </div>

              <div className="lead-form-group" style={{ marginTop: "10px" }}>
                <label>Reassign To Owner *</label>
                <Select value={quickOwner ? { value: quickOwner, label: quickOwner } : null} onChange={(opt) => setQuickOwner(opt ? opt.value : "")} options={ownersList.map((own) => ({ value: own, label: own }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="-- SELECT OWNER --" isClearable/>
              </div>

              <div className="lead-form-group" style={{ marginTop: "10px" }}>
                <label>Reassignment Note</label>
                <textarea rows={3} className="lead-form-control" value={reassignNote} onChange={(e) => setReassignNote(e.target.value)} placeholder="Reason for reassigning..."/>
              </div>

              <div className="lead-drawer-footer">
                <button type="button" className="btn-save-drawer" onClick={handleSaveReassignModal}>
                  <Save size={14} style={{ marginRight: "4px" }}/> Reassign Lead
                </button>
              </div>
            </div>
          </div>
        </div>)}

      {/* Modal: Import CSV */}
      {showImportModal && (<div className="lead-drawer-overlay" onClick={() => setShowImportModal(false)}>
          <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lead-drawer-header">
              <h3>Import Leads CSV</h3>
              <button className="lead-drawer-close" onClick={() => setShowImportModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <div className="lead-drawer-body">
              <div style={{ padding: "15px" }}>
                <p style={{ fontSize: "13px", color: "#555", marginBottom: "15px" }}>
                  Select a CSV file to bulk import leads into Contact Us table. Ensure the file contains headers:
                  Name, Email, Contact, City, Course, Centre, Owner.
                </p>
                <input type="file" accept=".csv" className="lead-form-control" style={{ display: "block", marginBottom: "15px" }}/>
              </div>
              
              <div className="lead-drawer-footer">
                <button className="btn-save-drawer" onClick={() => {
                alert("CSV Import simulated successfully!");
                setShowImportModal(false);
                fetchLeads();
            }}>
                  <Upload size={14} style={{ marginRight: "4px" }}/> Upload & Import
                </button>
              </div>
            </div>
          </div>
        </div>)}

      <CollegeAllotmentModal
        lead={editingCollegeLead}
        availableColleges={availableColleges}
        onClose={() => setEditingCollegeLead(null)}
        onSuccess={fetchLeads}
      />

      {/* Modal Popup for Alloted College or Lead History Details */}
      {popupInfo && (<div className="lead-drawer-overlay" onClick={() => setPopupInfo(null)} style={{ justifyContent: "center", alignItems: "center" }}>
          <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()} style={{ height: "auto", maxHeight: "80vh", borderRadius: "6px", maxWidth: "450px" }}>
            <div className="lead-drawer-header">
              <h3>{popupInfo.title}</h3>
              <button type="button" className="lead-drawer-close" onClick={() => setPopupInfo(null)}>&times;</button>
            </div>
            <div style={{ padding: "20px", fontSize: "13px", whiteSpace: "pre-line" }}>
              {popupInfo.content}
            </div>
            <div style={{ padding: "10px 20px", textAlign: "right", backgroundColor: "#f8f9fa", borderTop: "1px solid #eee" }}>
              <button type="button" className="btn btn-default btn-sm" onClick={() => setPopupInfo(null)}>Close</button>
            </div>
          </div>
        </div>)}
    </AdminLayout>);
};
export default ContactUsPage;
