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
import "./PartnerWithUsPage.css";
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
    return `${year}-${month}-${day}`;
};
const INITIAL_MOCK_LEADS = [
    {
        ID: 7,
        name: "Nikita Agrawal",
        email: "nikita@ttachinchwad.com",
        contact: "9665559921",
        state: "Maharashtra",
        city: "Pune",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Cold",
        verified: 1,
        course: "",
        centre: "",
        createdon: "11/07/2026, 11:14:27 AM",
        rd: "11/07/2026, 11:14:27 AM",
        remarks: "",
    },
    {
        ID: 6,
        name: "Ridhima",
        email: "ridhima@mastersunion.org",
        contact: "+91 7835949739",
        state: "Haryana",
        city: "Gurgaon",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Cold",
        verified: 1,
        course: "",
        centre: "",
        createdon: "03/06/2026, 06:29:38 PM",
        rd: "03/06/2026, 06:29:38 PM",
        remarks: "",
    },
    {
        ID: 5,
        name: "Akash",
        email: "AKASHVIKRAM112@GMAIL.COM",
        contact: "09473916133",
        state: "Delhi (NCR)",
        city: "South Delhi",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Cold",
        verified: 1,
        course: "",
        centre: "",
        createdon: "02/05/2026, 07:32:03 PM",
        rd: "02/05/2026, 07:32:03 PM",
        remarks: "",
    },
    {
        ID: 4,
        name: "Afrin Manga",
        email: "afrin.manga@21kschool.com",
        contact: "9108985480",
        state: "Karnataka",
        city: "Bengaluru (Bangalore) Urban",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Untouched",
        verified: 1,
        course: "",
        centre: "",
        createdon: "31/03/2026, 02:38:42 PM",
        rd: "31/03/2026, 02:38:42 PM",
        remarks: "",
    },
    {
        ID: 3,
        name: "Shivanand Mogha",
        email: "tutorarc@gmail.com",
        contact: "09968122049",
        state: "Delhi (NCR)",
        city: "South East Delhi",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Untouched",
        verified: 1,
        course: "",
        centre: "",
        createdon: "26/03/2026, 12:12:48 AM",
        rd: "26/03/2026, 12:12:48 AM",
        remarks: "",
    },
    {
        ID: 2,
        name: "Ar. Nikita Shailesh Makhasana",
        email: "nikita.makhasana@nitte.edu.in",
        contact: "09833162498",
        state: "Karnataka",
        city: "Dakshina Kannada",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Not Reachable",
        verified: 1,
        course: "",
        centre: "",
        createdon: "05/03/2026, 09:31:56 AM",
        rd: "05/03/2026, 09:31:56 AM",
        remarks: "",
    },
    {
        ID: 1,
        name: "Abhinav Kumar",
        email: "abhinav.kumar@ciiih.com",
        contact: "06201474475",
        state: "Haryana",
        city: "Gurgaon",
        utm_source: "Website",
        utm_campaign: "partner-with-us",
        leadstatus: "Cold job",
        verified: 1,
        course: "",
        centre: "",
        createdon: "18/02/2026, 12:59:53 PM",
        rd: "18/02/2026, 12:59:53 PM",
        remarks: "",
    },
];
const PartnerWithUsPage = () => {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [total, setTotal] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    const [selectedCounselor, setSelectedCounselor] = useState("");
    // 3-Dots Dropdown & Action Modals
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
    // Dynamic dropdown metadata from MySQL
    const [, setCoursesList] = useState([]);
    const [, setCentresList] = useState([]);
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
    const [selectedCampaigns, setSelectedCampaigns] = useState(["partner-with-us"]);
    // Add / Edit Lead Form state
    const [formName, setFormName] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formMobile, setFormMobile] = useState("");
    const [formAltMobile, setFormAltMobile] = useState("");
    const [formState, setFormState] = useState("");
    const [formCity, setFormCity] = useState("");
    const [formGrade, setFormGrade] = useState("");
    const [formLocationPref, setFormLocationPref] = useState("");
    const [formCoursePrep, setFormCoursePrep] = useState("");
    const [formPreparingFor, setFormPreparingFor] = useState("");
    const [formSource, setFormSource] = useState("Website");
    const [formCampaign, setFormCampaign] = useState("partner-with-us");
    const [formLeadStage, setFormLeadStage] = useState("Untouched");
    const [formLeadSubStage, setFormLeadSubStage] = useState("");
    const [formCourse, setFormCourse] = useState("");
    const [formCentre, setFormCentre] = useState("");
    const [formOwner, setFormOwner] = useState("");
    const [formVerify, setFormVerify] = useState("");
    const [formFeeBudget, setFormFeeBudget] = useState("");
    const [formLocation, setFormLocation] = useState("");
    const [formRemarks, setFormRemarks] = useState("");
    // Import Leads state
    const [importFile, setImportFile] = useState(null);
    const [importPreview, setImportPreview] = useState([]);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);
    // Load dynamic dropdown options from MySQL settings and user access
    useEffect(() => {
        const loadMetadata = async () => {
            try {
                const [settRes, userRes] = await Promise.allSettled([
                    crmAPI.getOperationalSettings(),
                    crmAPI.getUserAccess(),
                ]);
                if (settRes.status === "fulfilled" && settRes.value.data.success) {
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
                if (userRes.status === "fulfilled" && userRes.value.data.success) {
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
        loadMetadata();
    }, []);
    const defaultStages = ["Untouched", "Fresh Lead", "Cold", "Warm", "Hot", "Closed"];
    const allStages = Array.from(new Set([...stagesList, ...defaultStages]));
    const filterStageOptions = allStages.map((st) => ({ value: st, label: st }));
    const filterOwnerOptions = ownersList.map((ow) => ({ value: ow, label: ow }));
    const defaultSources = ["Website", "JustDial", "Sulekha", "Facebook", "Google", "Walk-in"];
    const allSources = Array.from(new Set([...sourcesList, ...defaultSources]));
    const filterSourceOptions = allSources.map((s) => ({ value: s, label: s }));
    const filterCampaignOptions = [
        { value: "partner-with-us", label: "Partner With Us" },
        { value: "work-with-us", label: "Work With Us" },
        { value: "contact-us", label: "Contact Us" },
        { value: "interest-form", label: "Interested in Form" },
        { value: "scholarship-test", label: "Scholarship Test" },
    ];
    const quickOwnerOptions = [
        { value: "", label: "Select Counselor" },
        ...ownersList.map((ow) => ({ value: ow, label: ow })),
    ];
    const toISODate = (dmy) => {
        if (!dmy) return undefined;
        if (/^\d{4}-\d{2}-\d{2}$/.test(dmy)) return dmy;
        const parts = dmy.split("-");
        if (parts.length === 3) {
            return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
        return dmy;
    };

    // Fetch dynamic leads from MySQL
    const fetchLeads = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getLeadsManager({
                startDate: toISODate(startDate),
                endDate: toISODate(endDate),
                leadStage: selectedLeadStatuses.length > 0 ? selectedLeadStatuses.join(",") : undefined,
                owner: selectedAssignIds.length > 0 ? selectedAssignIds.join(",") : undefined,
                source: selectedSources.length > 0 ? selectedSources.join(",") : undefined,
                campaign: selectedCampaigns.length > 0 ? selectedCampaigns.join(",") : undefined,
                page,
                limit: pageSize,
            });
            if (res.data && res.data.success) {
                setLeads(Array.isArray(res.data.leads) ? res.data.leads : []);
                setTotal(res.data.total ?? 0);
                if (Array.isArray(res.data.colleges) && res.data.colleges.length > 0) {
                    setAvailableColleges(res.data.colleges.map((c) => ({ id: c.id, name: c.name })));
                }
            }
        }
        catch (e) {
            console.error("Failed to fetch leads dynamically:", e);
            setLeads([]);
            setTotal(0);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchLeads();
    }, [page]);
    const handleApplyFilters = (e) => {
        if (e)
            e.preventDefault();
        setPage(1);
        fetchLeads();
    };
    const handleEmptyTable = () => {
        if (leads.length === 0) {
            fetchLeads();
        }
        else {
            setLeads([]);
        }
    };
    // Export Data to CSV
    const handleExportData = () => {
        if (leads.length === 0) {
            alert("No lead records available to export.");
            return;
        }
        const headers = [
            "SN",
            "Registered Name",
            "Registered Email",
            "Mobile No",
            "State",
            "City",
            "Source",
            "Campaign",
            "Created On",
            "Remarks",
        ];
        const rows = leads.map((l, idx) => [
            l.ID || (total - ((page - 1) * pageSize + idx)),
            `"${(l.name || "").replace(/"/g, '""')}"`,
            `"${l.email || ""}"`,
            `"${l.contact || ""}"`,
            `"${l.state || ""}"`,
            `"${l.city || ""}"`,
            `"${l.utm_source || "Website"}"`,
            `"${l.utm_campaign || "partner-with-us"}"`,
            `"${l.createdon || l.rd || ""}"`,
            `"${(l.remarks || "").replace(/"/g, '""')}"`,
        ]);
        const csvContent = "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Partner_With_Us_Leads_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    // Checkbox select handlers
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(leads.map((l) => l.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk Counselor Assignment
    const handleAssignCounselor = async () => {
        if (selectedIds.length === 0) {
            alert("Please select lead records from the table first!");
            return;
        }
        if (!selectedCounselor) {
            alert("Please select a counselor to assign!");
            return;
        }
        try {
            await crmAPI.bulkLeads(selectedIds, "Assign", selectedCounselor);
            alert(`Successfully assigned ${selectedIds.length} lead(s) to ${selectedCounselor}!`);
            setSelectedIds([]);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to assign counselor.");
        }
    };
    // Close dropdown on outside click
    useEffect(() => {
        const handleOutsideClick = () => {
            setActiveActionDropdown(null);
        };
        window.addEventListener("click", handleOutsideClick);
        return () => window.removeEventListener("click", handleOutsideClick);
    }, []);
    // Quick Change Stage Modal Handlers
    const openStageModal = (lead) => {
        setStageModalLead(lead);
        setQuickStage(lead.leadstatus || "Untouched");
        setQuickSubStage(lead.leadsubstage || "");
        setStageOwner(lead.owner || (ownersList.length > 0 ? ownersList[0] : ""));
        setStageFollowup1(getTodayString());
        setStageFollowup2("");
        setStageNote(lead.remarks || "");
        setShowStageModal(true);
    };
    const handleSaveQuickStage = async (e) => {
        e.preventDefault();
        if (!stageModalLead)
            return;
        try {
            await crmAPI.updateLead(stageModalLead.ID, {
                leadstatus: quickStage,
                leadsubstage: quickSubStage,
                owner: stageOwner || stageModalLead.owner,
                remarks: stageNote || stageModalLead.remarks,
            });
            alert("Lead stage updated successfully!");
            setShowStageModal(false);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to update lead stage.");
        }
    };
    // Quick Reassign Owner Modal Handlers
    const openReassignModal = (lead) => {
        setReassignModalLead(lead);
        setQuickOwner(lead.owner || (ownersList.length > 0 ? ownersList[0] : ""));
        setReassignNote(lead.remarks || "");
        setShowReassignModal(true);
    };
    const handleSaveQuickOwner = async (e) => {
        e.preventDefault();
        if (!reassignModalLead)
            return;
        try {
            await crmAPI.updateLead(reassignModalLead.ID, {
                owner: quickOwner,
                remarks: reassignNote || reassignModalLead.remarks,
            });
            alert(`Lead successfully assigned to ${quickOwner}!`);
            setShowReassignModal(false);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to reassign lead.");
        }
    };
    // Delete Lead
    const handleDeleteLead = async (id) => {
        const confirmed = await showConfirm("Are you sure you want to delete this lead?", {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await crmAPI.deleteLead(id);
            showSuccess("Lead deleted successfully.");
            fetchLeads();
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to delete lead.");
        }
    };
    // Add & Edit Lead Drawers
    const openAddDrawer = () => {
        setEditingLead(null);
        setFormName("");
        setFormEmail("");
        setFormMobile("");
        setFormAltMobile("");
        setFormState("");
        setFormCity("");
        setFormGrade("");
        setFormLocationPref("");
        setFormCoursePrep("");
        setFormPreparingFor("");
        setFormSource("Website");
        setFormCampaign("partner-with-us");
        setFormLeadStage("Untouched");
        setFormLeadSubStage("");
        setFormCourse("");
        setFormCentre("");
        setFormOwner("");
        setFormVerify("");
        setFormFeeBudget("");
        setFormLocation("");
        setFormRemarks("");
        setShowAddDrawer(true);
    };
    const openEditDrawer = (lead) => {
        setEditingLead(lead);
        setFormName(lead.name || "");
        setFormEmail(lead.email || "");
        setFormMobile(lead.contact || "");
        setFormAltMobile(lead.acontact || "");
        setFormState(lead.state || "");
        setFormCity(lead.city || "");
        setFormGrade(lead.grade || "");
        setFormLocationPref(lead.location_preference || "");
        setFormCoursePrep(lead.course_preparation || "");
        setFormPreparingFor(lead.preparing_for || "");
        setFormSource(lead.utm_source || "Website");
        setFormCampaign(lead.utm_campaign || "partner-with-us");
        setFormLeadStage(lead.leadstatus || "Untouched");
        setFormLeadSubStage(lead.leadsubstage || "");
        setFormCourse(lead.course || "");
        setFormCentre(lead.centre || "");
        setFormOwner(lead.owner || "");
        setFormVerify(lead.verified === 1 ? "Verified" : lead.verified === 0 ? "Unverified" : "");
        setFormFeeBudget(lead.fee_budget || "");
        setFormLocation(lead.location || "");
        setFormRemarks(lead.remarks || "");
        setShowAddDrawer(true);
    };
    const handleSaveLead = async (e) => {
        e.preventDefault();
        if (!formName.trim() || !formMobile.trim()) {
            alert("Name and Mobile are required!");
            return;
        }
        const payload = {
            name: formName.trim(),
            email: formEmail.trim(),
            contact: formMobile.trim(),
            acontact: formAltMobile.trim(),
            state: formState.trim(),
            city: formCity.trim(),
            grade: formGrade,
            location_preference: formLocationPref.trim(),
            course_preparation: formCoursePrep,
            preparing_for: formPreparingFor.trim(),
            utm_source: formSource || "Website",
            utm_campaign: formCampaign.trim() || "partner-with-us",
            leadstatus: formLeadStage || "Untouched",
            leadsubstage: formLeadSubStage,
            course: formCourse || formCoursePrep,
            centre: formCentre,
            owner: formOwner,
            verified: formVerify === "Verified" ? 1 : formVerify === "Unverified" ? 0 : 1,
            fee_budget: formFeeBudget,
            location: formLocation.trim(),
            remarks: formRemarks.trim(),
        };
        try {
            if (editingLead) {
                await crmAPI.updateLead(editingLead.ID, payload);
                alert("Lead updated successfully!");
            }
            else {
                await crmAPI.createLead(payload);
                alert("New Lead added successfully!");
            }
            setShowAddDrawer(false);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save lead.");
        }
    };
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    // Render pagination buttons (e.g. « 1 2 3 »)
    const renderPaginationButtons = () => {
        if (totalPages <= 1)
            return null;
        const pages = [];
        for (let i = 1; i <= totalPages; i++) {
            pages.push(i);
        }
        return (<div className="pwu-pagination">
        <button type="button" className="pwu-page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} title="Previous Page">
          &laquo;
        </button>
        {pages.map((p) => (<button key={p} type="button" className={`pwu-page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)}>
            {p}
          </button>))}
        <button type="button" className="pwu-page-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)} title="Next Page">
          &raquo;
        </button>
      </div>);
    };
    return (<AdminLayout pageName="Partner With Us" onEmptyTable={handleEmptyTable} onExportData={handleExportData}>
      <div className="pwu-page-container">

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
            <button type="button" className="btn-import-exact" onClick={() => {
              setImportFile(null);
              setImportPreview([]);
              setShowImportModal(true);
            }} title="Import Data">
              <Upload size={14}/> IMPORT
            </button>
          </div>
        </div>

        {/* Assigned Counselor Toolbar (Left) & Bulk Action Buttons (Right) */}
        <div className="pwu-assigned-counselor-bar" style={{ padding: "4px 0 10px 0", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span>Assigned Counselor :</span>
            <Select classNamePrefix="lead-assign-select" options={quickOwnerOptions} value={quickOwnerOptions.find((opt) => opt.value === String(selectedCounselor)) || quickOwnerOptions[0]} onChange={(opt) => setSelectedCounselor(opt ? opt.value : "")} isSearchable placeholder="Select" styles={quickAssignSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            <button type="button" className="btn-pwu-assign" onClick={handleAssignCounselor} style={{ height: "28px", cursor: "pointer", padding: "0 12px", borderRadius: "3px", border: "1px solid #ccc", background: "#f5f5f5", color: "#333" }}>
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
                const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} lead(s) as Active (Touched)?`, {
                  title: "Confirm Activation",
                  confirmButtonText: "Yes, Mark Active",
                  isDanger: false,
                });
                if (confirmed) {
                  try {
                    await crmAPI.bulkLeads(selectedIds, "ON");
                    showSuccess(`Marked ${selectedIds.length} lead(s) as Active (Touched).`);
                    setSelectedIds([]);
                    fetchLeads();
                  }
                  catch (err) {
                    showError(err.response?.data?.message || "Failed to update status.");
                  }
                }
              }} style={{ background: "#FFF", border: "1px solid #009966", cursor: "pointer", padding: "4px 12px", color: "#009966", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#009966", display: "inline-block" }}></span> Touched
              </button>
              <button type="button" onClick={async () => {
                const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} lead(s) as Inactive (Untouched)?`, {
                  title: "Confirm Deactivation",
                  confirmButtonText: "Yes, Mark Inactive",
                  isDanger: true,
                });
                if (confirmed) {
                  try {
                    await crmAPI.bulkLeads(selectedIds, "OFF");
                    showSuccess(`Marked ${selectedIds.length} lead(s) as Inactive (Untouched).`);
                    setSelectedIds([]);
                    fetchLeads();
                  }
                  catch (err) {
                    showError(err.response?.data?.message || "Failed to update status.");
                  }
                }
              }} style={{ background: "#FFF", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FF0000", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#FF0000", display: "inline-block" }}></span> Untouched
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

        {/* Main Table matching Screenshot */}
        <div className="pwu-table-card">
          {loading ? (<div style={{ padding: "40px", textAlign: "center", color: "#666" }}>
              <RefreshCw size={24} className="spin-icon" style={{ marginBottom: "8px" }}/>
              <div>Loading Partner With Us Leads from MySQL...</div>
            </div>) : leads.length === 0 ? (<div style={{ padding: "40px", textAlign: "center", color: "#888" }}>
              No partner-with-us leads found matching selected filters.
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
                                from: "/partner-with-us",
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
                              <a onClick={() => navigate(`/lead_history?id=${row.ID}`, { state: { from: "/partner-with-us", leadIds: leads.map((l) => l.ID) } })}>
                                View Lead History
                              </a>
                              <a onClick={() => openEditDrawer(row)}>
                                Edit
                              </a>
                              <a onClick={() => openStageModal(row)}>
                                Change Lead Stage
                              </a>
                              <a onClick={() => openReassignModal(row)}>
                                Lead Re Assigned
                              </a>
                              {hasResume && (<a href={row.remarks} target="_blank" rel="noreferrer">
                                  <ExternalLink size={13} color="#00a65a" style={{ display: 'inline', marginRight: '4px' }}/> View Resume
                                </a>)}
                              <a className="text-danger" onClick={() => handleDeleteLead(row.ID)}>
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

        {/* ================= MODAL 1: CHANGE LEAD STAGE (SLIDE-IN DRAWER) ================= */}
        {showStageModal && stageModalLead && (<div className="lead-drawer-overlay" onClick={() => setShowStageModal(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>Update Lead</h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowStageModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveQuickStage} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="lead-drawer-body">
                  <div className="drawer-lead-title">
                    {stageModalLead.name || "Lead"} Details
                  </div>

                  {/* Lead Stage */}
                  <div>
                    <Select value={quickStage ? { value: quickStage, label: quickStage } : null} onChange={(opt) => setQuickStage(opt ? opt.value : "")} options={stagesList.map((st) => ({ value: st, label: st }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Stage" isClearable/>
                  </div>

                  {/* Select Lead Sub Stage */}
                  <div style={{ marginTop: "10px" }}>
                    <Select value={quickSubStage ? { value: quickSubStage, label: quickSubStage } : null} onChange={(opt) => setQuickSubStage(opt ? opt.value : "")} options={subStagesList.map((sub) => ({ value: sub, label: sub }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Lead Sub Stage" isClearable/>
                  </div>

                  {/* Owner / Center Email */}
                  <div style={{ marginTop: "10px" }}>
                    <Select value={stageOwner ? { value: stageOwner, label: stageOwner } : null} onChange={(opt) => setStageOwner(opt ? opt.value : "")} options={ownersList.map((ow) => ({ value: ow, label: ow }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Owner / Center" isClearable/>
                  </div>

                  {/* Followup Date 1 */}
                  <div>
                    <input type="text" className="lead-form-input" placeholder="Followup Date" value={stageFollowup1} onChange={(e) => setStageFollowup1(e.target.value)}/>
                  </div>

                  {/* Followup Date 2 */}
                  <div>
                    <input type="text" className="lead-form-input" placeholder="Followup Date" value={stageFollowup2} onChange={(e) => setStageFollowup2(e.target.value)}/>
                  </div>

                  {/* Note */}
                  <div>
                    <textarea className="lead-form-textarea" placeholder="Note" value={stageNote} onChange={(e) => setStageNote(e.target.value)}/>
                  </div>

                  {/* Save Button */}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "2px" }}>
                    <button type="submit" className="btn-drawer-save">
                      <Save size={15}/> Save
                    </button>
                  </div>

                  {/* Previous Activities Section */}
                  <div className="previous-activities-box">
                    <div className="previous-activities-header">Previous Activities</div>

                    <div className="activity-log-item">
                      <div className="activity-log-desc">
                        {stageModalLead.owner || "Lucknow"} changed lead stage of from Untouched() to Stage: {stageModalLead.leadstatus || "Cold"}()
                      </div>
                      <div className="activity-log-note">
                        {stageModalLead.remarks || "Partner With Us Inquiry"}
                      </div>
                    </div>

                    <div className="activity-log-item">
                      <div className="activity-log-desc">
                        {stageModalLead.owner || "Vishal Singh"} Reassigned the Lead on {stageModalLead.createdon || stageModalLead.rd || "27/09/2026, 11:34:05 AM"}
                      </div>
                      <div className="activity-log-note">
                        Partner proposal received
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>)}

        {/* ================= MODAL 2: REASSIGN LEAD (SLIDE-IN DRAWER) ================= */}
        {showReassignModal && reassignModalLead && (<div className="lead-drawer-overlay" onClick={() => setShowReassignModal(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>Update Lead</h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowReassignModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveQuickOwner} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="lead-drawer-body">
                  <div className="drawer-lead-title">
                    {reassignModalLead.name || "Lead"} Details
                  </div>

                  {/* Owner / Center Email */}
                  <div>
                    <Select value={quickOwner ? { value: quickOwner, label: quickOwner } : null} onChange={(opt) => setQuickOwner(opt ? opt.value : "")} options={ownersList.map((ow) => ({ value: ow, label: ow }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Counselor / Owner" isClearable/>
                  </div>

                  {/* Note */}
                  <div>
                    <textarea className="lead-form-textarea" placeholder="Note" value={reassignNote} onChange={(e) => setReassignNote(e.target.value)} rows={4}/>
                  </div>

                  {/* Update Owner Button */}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                    <button type="submit" className="btn-drawer-save">
                      <Save size={15}/> Update Owner
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>)}

        {/* ================= DRAWER 3: ADD / EDIT LEAD (SLIDE-IN DRAWER) ================= */}
        {showAddDrawer && (<div className="lead-drawer-overlay" onClick={() => setShowAddDrawer(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>{editingLead ? "Edit Lead Details" : "Add Lead Details"}</h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowAddDrawer(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveLead} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="lead-drawer-body">
                  {/* Name | Email */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="Name" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                    <input type="email" className="lead-form-input" placeholder="Email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                  </div>

                  {/* Mobile | Alternate Mobile */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="Mobile" value={formMobile} onChange={(e) => setFormMobile(e.target.value)} required/>
                    <input type="text" className="lead-form-input" placeholder="Alternate Mobile" value={formAltMobile} onChange={(e) => setFormAltMobile(e.target.value)}/>
                  </div>

                  {/* State | City */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="State" value={formState} onChange={(e) => setFormState(e.target.value)}/>
                    <input type="text" className="lead-form-input" placeholder="City" value={formCity} onChange={(e) => setFormCity(e.target.value)}/>
                  </div>

                  {/* Source | Campaign Query */}
                  <div className="lead-form-row-2">
                    <Select value={formSource ? { value: formSource, label: formSource } : { value: "Website", label: "Website" }} onChange={(opt) => setFormSource(opt ? opt.value : "Website")} options={[{ value: "Website", label: "Website" }, ...sourcesList.filter((s) => s !== "Website").map((src) => ({ value: src, label: src }))]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Source"/>
                    <input type="text" className="lead-form-input" placeholder="Campaign / Query" value={formCampaign} onChange={(e) => setFormCampaign(e.target.value)}/>
                  </div>

                  {/* Lead Stage | Assigned Owner */}
                  <div className="lead-form-row-2">
                    <Select value={formLeadStage ? { value: formLeadStage, label: formLeadStage } : null} onChange={(opt) => setFormLeadStage(opt ? opt.value : "")} options={stagesList.map((st) => ({ value: st, label: st }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Stage"/>
                    <Select value={formOwner ? { value: formOwner, label: formOwner } : null} onChange={(opt) => setFormOwner(opt ? opt.value : "")} options={ownersList.map((ow) => ({ value: ow, label: ow }))} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Owner" isClearable/>
                  </div>

                  {/* Remarks */}
                  <div>
                    <textarea rows={3} className="lead-form-textarea" placeholder="Remarks / Notes" value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)}/>
                  </div>

                  {/* Save Button */}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px", marginBottom: "16px" }}>
                    <button type="submit" className="btn-drawer-save">
                      <Save size={15}/> Save
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>)}

        {/* ================= MODAL 4: IMPORT LEADS CSV ================= */}
        {showImportModal && (<div className="import-modal-overlay" onClick={() => setShowImportModal(false)}>
            <div className="import-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="import-modal-header">
                <h3>
                  <Upload size={18} color="#3c8dbc"/> Import Leads to MySQL
                </h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowImportModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <div style={{ padding: "20px" }}>
                <p style={{ fontSize: "13px", color: "#555", marginBottom: "15px" }}>
                  Upload a CSV file containing partner leads. Supported columns: <code>Name, Mobile, Email, City, State, Remarks</code>.
                </p>

                <div className="import-dropzone" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={32} color="#3c8dbc" style={{ marginBottom: "8px" }}/>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: "#333" }}>
                    {importFile ? importFile.name : "Click to select CSV File"}
                  </div>
                  <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>
                    {importFile
                ? `${(importFile.size / 1024).toFixed(1)} KB - Ready to Import`
                : "Supports standard comma-separated (.csv) format"}
                  </div>
                  <input type="file" ref={fileInputRef} accept=".csv,text/csv" style={{ display: "none" }} onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file)
                    return;
                setImportFile(file);
                const reader = new FileReader();
                reader.onload = (evt) => {
                    const text = evt.target?.result;
                    if (!text)
                        return;
                    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
                    if (lines.length < 2)
                        return;
                    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/['"]/g, ""));
                    const parsed = [];
                    for (let i = 1; i < lines.length; i++) {
                        const line = lines[i];
                        if (!line.trim())
                            continue;
                        const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
                        const rowObj = {};
                        headers.forEach((h, idx) => {
                            const val = values[idx] || "";
                            if (h.includes("name"))
                                rowObj.name = val;
                            else if (h.includes("mobile") || h.includes("phone") || h.includes("contact"))
                                rowObj.contact = val;
                            else if (h.includes("email"))
                                rowObj.email = val;
                            else if (h.includes("city"))
                                rowObj.city = val;
                            else if (h.includes("state"))
                                rowObj.state = val;
                            else if (h.includes("remark"))
                                rowObj.remarks = val;
                        });
                        if (rowObj.name || rowObj.contact)
                            parsed.push(rowObj);
                    }
                    setImportPreview(parsed);
                };
                reader.readAsText(file);
            }}/>
                </div>

                {importPreview.length > 0 && (<div style={{ fontSize: "12px", color: "#00a65a", fontWeight: 600, marginTop: "8px" }}>
                    ✓ {importPreview.length} valid partner records detected
                  </div>)}
              </div>

              <div style={{
                padding: "12px 20px",
                background: "#f8f9fb",
                borderTop: "1px solid #e2e5e8",
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
            }}>
                <button type="button" onClick={() => setShowImportModal(false)} style={{
                padding: "6px 14px",
                fontSize: "12px",
                border: "1px solid #ddd",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                  Cancel
                </button>
                <button type="button" disabled={importPreview.length === 0 || importing} onClick={async () => {
                if (importPreview.length === 0)
                    return;
                setImporting(true);
                try {
                    await crmAPI.importLeads(importPreview.map((r) => ({
                        ...r,
                        utm_campaign: "partner-with-us",
                        utm_source: "Website",
                    })));
                    alert(`Successfully imported ${importPreview.length} partner lead records!`);
                    setShowImportModal(false);
                    setImportFile(null);
                    setImportPreview([]);
                    fetchLeads();
                }
                catch (err) {
                    alert(err.response?.data?.message || "Failed to import leads.");
                }
                finally {
                    setImporting(false);
                }
            }} style={{
                padding: "6px 18px",
                fontSize: "12px",
                fontWeight: 600,
                border: "none",
                background: importPreview.length === 0 ? "#ccc" : "#00a65a",
                color: "#fff",
                borderRadius: "3px",
                cursor: importPreview.length === 0 || importing ? "not-allowed" : "pointer",
            }}>
                  {importing ? "Importing..." : `Import ${importPreview.length} Leads`}
                </button>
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
      </div>
    </AdminLayout>);
};
export default PartnerWithUsPage;
