import React, { useState, useEffect, useRef } from "react";
import { Plus, Upload, MoreVertical, RefreshCw, X, Save, ExternalLink, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker, { getTodayFormatted } from "../components/common/CustomDatePicker";
import { crmAPI } from "../services/api";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select, { components, } from "react-select";
import { drawerSelectStyles } from "../components/common/ReactSelectStyles";
import "./ScholarshipTestPage.css";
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
const INITIAL_MOCK_LEADS = [
    {
        ID: 6,
        name: "Sneha Mariam Mani",
        email: "snehamm20@gmail.com",
        contact: "9995821882",
        state: "Kerala",
        city: "Thiruvananthapuram",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Cold",
        verified: 1,
        course: "",
        centre: "",
        createdon: "15/09/2026, 01:35:20 PM",
        rd: "15/09/2026, 01:35:20 PM",
        remarks: "",
    },
    {
        ID: 5,
        name: "Ananya Gupta",
        email: "ananyaguptax110@gmail.com",
        contact: "6399747546",
        state: "Uttar Pradesh",
        city: "Pilibhit",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Warm",
        verified: 1,
        course: "",
        centre: "",
        createdon: "08/07/2026, 02:24:40 PM",
        rd: "08/07/2026, 02:24:40 PM",
        remarks: "",
    },
    {
        ID: 4,
        name: "Tejaswini Sanjay Bodhare",
        email: "tejuyt0609@gmail.com",
        contact: "7507195511",
        state: "Maharashtra",
        city: "Nashik",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Hot",
        verified: 1,
        course: "",
        centre: "",
        createdon: "04/07/2026, 02:08:56 PM",
        rd: "04/07/2026, 02:08:56 PM",
        remarks: "",
    },
    {
        ID: 3,
        name: "Anam Siddiqui",
        email: "anam2008siddiqui@gmail.com",
        contact: "9243808849",
        state: "Chhattisgarh",
        city: "Korba",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Hot",
        verified: 1,
        course: "",
        centre: "",
        createdon: "24/06/2026, 02:17:18 PM",
        rd: "24/06/2026, 02:17:18 PM",
        remarks: "",
    },
    {
        ID: 2,
        name: "Vaishnavi Baranwal",
        email: "vaishnavibaranwal224@gmail.com",
        contact: "08319909058",
        state: "Karnataka",
        city: "Bengaluru (Bangalore) Urban",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Hot 7 days",
        verified: 1,
        course: "",
        centre: "",
        createdon: "19/06/2026, 06:53:50 PM",
        rd: "19/06/2026, 06:53:50 PM",
        remarks: "",
    },
    {
        ID: 1,
        name: "Hrishika Jaiswal",
        email: "sdfsandify@gmail.com",
        contact: "7836868478",
        state: "Delhi (NCR)",
        city: "New Delhi",
        utm_source: "Website",
        utm_campaign: "scholarship-test",
        leadstatus: "Warm Will call back",
        verified: 1,
        course: "",
        centre: "",
        createdon: "15/05/2026, 10:15:32 PM",
        rd: "15/05/2026, 10:15:32 PM",
        remarks: "",
    },
];
const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${day}-${month}-${year}`;
};
const ScholarshipTestPage = () => {
    const [leads, setLeads] = useState(INITIAL_MOCK_LEADS);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [total, setTotal] = useState(6);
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
    const [popupInfo, setPopupInfo] = useState(null);
    // Filter Bar state
    const [startDate, setStartDate] = useState("2025-01-01");
    const [endDate, setEndDate] = useState(getTodayString());
    // Filter Dropdown selections (multi-select arrays)
    const [selectedLeadStatuses, setSelectedLeadStatuses] = useState([]);
    const [selectedAssignIds, setSelectedAssignIds] = useState([]);
    const [selectedSources, setSelectedSources] = useState([]);
    const [selectedCampaigns, setSelectedCampaigns] = useState(["scholarship-test"]);
    // Form State
    const [formName, setFormName] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formContact, setFormContact] = useState("");
    const [formAltContact, setFormAltContact] = useState("");
    const [formCity, setFormCity] = useState("");
    const [formState, setFormState] = useState("");
    const [formUtmSource, setFormUtmSource] = useState("");
    const [formUtmCampaign, setFormUtmCampaign] = useState("scholarship-test");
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
        { value: "scholarship-test", label: "Scholarship Test" },
        { value: "work-with-us", label: "Work With Us" },
        { value: "contact-us", label: "Contact Us" },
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
                queryFor: selectedCampaigns.length > 0 ? selectedCampaigns.join(",") : undefined,
            });
            if (res.data && res.data.success && Array.isArray(res.data.leads) && res.data.leads.length > 0) {
                setLeads(res.data.leads);
                setTotal(res.data.total || res.data.leads.length);
            }
            else if (res.data && res.data.success && res.data.leads && res.data.leads.length === 0) {
                if (selectedLeadStatuses.length > 0 || selectedAssignIds.length > 0 || selectedSources.length > 0) {
                    setLeads([]);
                    setTotal(0);
                }
                else {
                    setLeads(INITIAL_MOCK_LEADS);
                    setTotal(INITIAL_MOCK_LEADS.length);
                }
            }
        }
        catch (err) {
            console.error("Error fetching scholarship test leads:", err);
            setLeads(INITIAL_MOCK_LEADS);
            setTotal(INITIAL_MOCK_LEADS.length);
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
        setFormUtmSource("Website");
        setFormUtmCampaign("scholarship-test");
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
        setFormState(lead.state || "");
        setFormCity(lead.city || "");
        setFormGrade(lead.grade || "");
        setFormLocationPref(lead.location_preference || "");
        setFormCoursePrep(lead.course_preparation || "");
        setFormPreparingFor(lead.preparing_for || "");
        setFormUtmSource(lead.utm_source || "Website");
        setFormUtmCampaign(lead.utm_campaign || "scholarship-test");
        setFormLeadStatus(lead.leadstatus || "Untouched");
        setFormLeadSubStage(lead.leadsubstage || "");
        setFormVerified(String(lead.verified || 0));
        setFormCourse(lead.course || "NID/CEED (M.Des)");
        setFormCentre(lead.centre || "");
        setFormOwner(lead.owner || "");
        setFormFeeBudget(lead.fee_budget || "");
        setFormLocation(lead.location || "");
        setFormRemarks(lead.remarks || "");
        setShowAddDrawer(true);
        setActiveActionDropdown(null);
    };
    const handleSaveLead = async (e) => {
        e.preventDefault();
        if (!formName.trim() || !formContact.trim()) {
            alert("Name and Mobile are required!");
            return;
        }
        try {
            const payload = {
                name: formName.trim(),
                email: formEmail.trim(),
                contact: formContact.trim(),
                acontact: formAltContact.trim(),
                city: formCity.trim(),
                state: formState.trim(),
                utm_source: formUtmSource || "Website",
                utm_campaign: formUtmCampaign || "scholarship-test",
                leadstatus: formLeadStatus || "Untouched",
                leadsubstage: formLeadSubStage,
                verified: Number(formVerified),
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
        setQuickStage(lead.leadstatus || "Cold");
        setQuickSubStage(lead.leadsubstage || "");
        setStageOwner(lead.owner || (ownersList.length > 0 ? ownersList[0] : "Southex (info@pahaldesign.com)"));
        setStageFollowup1("");
        setStageFollowup2("");
        setStageNote(lead.remarks || "");
        setShowStageModal(true);
        setActiveActionDropdown(null);
    };
    const handleSaveStageModal = async (e) => {
        e.preventDefault();
        if (!stageModalLead)
            return;
        try {
            const res = await crmAPI.updateLead(stageModalLead.ID, {
                ...stageModalLead,
                leadstatus: quickStage,
                leadsubstage: quickSubStage,
                owner: stageOwner,
                remarks: stageNote || stageModalLead.remarks,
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
        setQuickOwner(lead.owner || (ownersList.length > 0 ? ownersList[0] : "Southex (info@pahaldesign.com)"));
        setReassignNote(lead.remarks || "");
        setShowReassignModal(true);
        setActiveActionDropdown(null);
    };
    const handleSaveReassignModal = async (e) => {
        e.preventDefault();
        if (!reassignModalLead)
            return;
        try {
            const res = await crmAPI.updateLead(reassignModalLead.ID, {
                ...reassignModalLead,
                owner: quickOwner,
                remarks: reassignNote || reassignModalLead.remarks,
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
        a.setAttribute("download", `scholarship_test_leads_${getTodayString()}.csv`);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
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
        return (<div className="st-pagination">
        <button type="button" className="st-page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} title="Previous Page">
          &laquo;
        </button>
        {pages.map((p) => (<button key={p} type="button" className={`st-page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)}>
            {p}
          </button>))}
        <button type="button" className="st-page-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)} title="Next Page">
          &raquo;
        </button>
      </div>);
    };
    return (
      <AdminLayout
        title="Scholarship Exam Leads"
        subtitle="Manage scholarship exam applicants, test scores, discount authorizations, and enrollments."
        onEmptyTable={() => fetchLeads()}
        onExportData={handleExportData}
      >
        <div className="st-page-container">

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

        {/* Sub Toolbar: All Records, + Add, IMPORT */}
        <div className="st-sub-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="st-sub-left" style={{ display: 'flex', alignItems: 'center', minHeight: '30px' }}>
            {selectedIds.length > 0 ? (<div style={{ display: "flex", gap: "10px" }}>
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
            }} style={{ background: "#FF0000", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FFFFFF", fontWeight: 500, borderRadius: "2px", fontSize: "12px" }}>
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
            }} style={{ background: "#FFF", border: "1px solid #009966", cursor: "pointer", padding: "4px 12px", color: "#009966", borderRadius: "2px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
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
            }} style={{ background: "#FFF", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FF0000", borderRadius: "2px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#FF0000", display: "inline-block" }}></span> Untouched
                </button>
              </div>) : (<div>
                <button type="button" className="btn-st-add" onClick={openAddDrawer} title="Add New Lead">
                  <Plus size={14}/> Add
                </button>
                <button type="button" className="btn-st-import" onClick={() => setShowImportModal(true)} title="Import Data" style={{ marginLeft: "10px" }}>
                  <Upload size={14}/> IMPORT
                </button>
              </div>)}
          </div>

          <div className="st-sub-right" style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="st-records-count" style={{ fontWeight: 600 }}>All Records : {total}</span>
            </div>
            
            {/* Render Pagination */}
            {renderPaginationButtons()}
          </div>
        </div>

        {/* Assigned Counselor Toolbar (Always Visible) */}
        <div className="st-assigned-counselor-bar" style={{ padding: "4px 0 10px 0", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
          <span>Assigned Counselor :</span>
          <Select classNamePrefix="lead-assign-select" options={quickOwnerOptions} value={quickOwnerOptions.find((opt) => opt.value === String(selectedCounselor)) || quickOwnerOptions[0]} onChange={(opt) => setSelectedCounselor(opt ? opt.value : "")} isSearchable placeholder="Select" styles={quickAssignSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          <button type="button" className="btn-st-assign" onClick={handleAssignCounselor} style={{ height: "28px", cursor: "pointer", padding: "0 12px", borderRadius: "3px", border: "1px solid #ccc", background: "#f5f5f5", color: "#333" }}>
            Assigned
          </button>
        </div>

        {/* Main Table */}
        <div className="st-table-card">
          {loading ? (<div style={{ padding: "40px", textAlign: "center", color: "#666" }}>
              <RefreshCw size={24} className="spin-icon" style={{ marginBottom: "8px" }}/>
              <div>Loading Scholarship Test Leads from MySQL...</div>
            </div>) : leads.length === 0 ? (<div style={{ padding: "40px", textAlign: "center", color: "#888" }}>
              No leads found matching selected filters.
            </div>) : (<table width="100%" border={0} cellPadding={0} cellSpacing={0} align="center" id="tblData" className="lead-table">
              <thead>
                <tr className="theader">
                  <td className="col-sn">SN</td>
                  <td className="col-check">
                    <input type="checkbox" id="selectall" title="Select All" style={{ cursor: "pointer" }} checked={leads.length > 0 && selectedIds.length === leads.length} onChange={toggleSelectAll}/>
                  </td>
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
                return (<tr key={row.ID} className={`tcontent ${isUntouched ? "untouched" : ""}`}>
                      <td className="col-sn">
                        <b title={row.utm_campaign || ""}>{snNumber}</b>
                      </td>
                      <td className="col-check">
                        <input type="checkbox" className="td" checked={selectedIds.includes(row.ID)} onChange={() => toggleSelect(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>
                      <td className="col-name">
                        <a className="lead-name-link" onClick={() => setPopupInfo({ title: `Lead Details - ${row.name}`, content: `ID: ${row.ID}\nSession ID: ${row.sessionid || 'N/A'}\nCreated: ${row.createdon || row.rd}\nStatus: ${row.leadstatus || 'Untouched'}` })}>
                          {row.name || "N/A"}
                        </a>
                        <span className="lead-stage-text">
                          {row.leadstatus || (isUntouched ? "Untouched" : "Touched")} {row.leadsubstage || ""}
                        </span>
                      </td>
                      <td className="col-alloted">
                        <a className="alloted-college-badge" onClick={() => setPopupInfo({ title: `Alloted College - ${row.name}`, content: `State: ${row.state || 'N/A'}\nCity: ${row.city || 'N/A'}\nLocation Preference: ${row.location_preference || 'Not set'}` })}>
                          Alloted College
                        </a>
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

        {/* ================= MODAL 1: CHANGE LEAD STAGE (SLIDE-IN DRAWER) ================= */}
        {showStageModal && stageModalLead && (<div className="lead-drawer-overlay" onClick={() => setShowStageModal(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>Update Lead</h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowStageModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveStageModal} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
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
                    <Select value={stageOwner ? { value: stageOwner, label: stageOwner } : null} onChange={(opt) => setStageOwner(opt ? opt.value : "")} options={[
                { value: "Southex (info@pahaldesign.com)", label: "Southex (info@pahaldesign.com)" },
                ...ownersList.filter((o) => o !== "Southex (info@pahaldesign.com)").map((ow) => ({ value: ow, label: ow })),
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Owner / Center" isClearable/>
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
                        {stageModalLead.owner || "Southex"} changed lead stage of {stageModalLead.email || "lead"} from Untouched() to Stage: {stageModalLead.leadstatus || "Cold"}()
                      </div>
                      <div className="activity-log-note">
                        {stageModalLead.remarks || "answered bt disconnected call in between"}
                      </div>
                    </div>

                    <div className="activity-log-item">
                      <div className="activity-log-desc">
                        {stageModalLead.owner || "Vishal Singh"} Reassigned the Lead on {stageModalLead.createdon || stageModalLead.rd || "15/09/2026, 01:55:30 PM"}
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

              <form onSubmit={handleSaveReassignModal} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="lead-drawer-body">
                  <div className="drawer-lead-title">
                    {reassignModalLead.name || "Lead"} Details
                  </div>

                  {/* Owner / Center Email */}
                  <div>
                    <Select value={quickOwner ? { value: quickOwner, label: quickOwner } : null} onChange={(opt) => setQuickOwner(opt ? opt.value : "")} options={[
                { value: "Southex (info@pahaldesign.com)", label: "Southex (info@pahaldesign.com)" },
                ...ownersList.filter((o) => o !== "Southex (info@pahaldesign.com)").map((ow) => ({ value: ow, label: ow })),
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Counselor / Owner" isClearable/>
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

        {/* ================= DRAWER 3: EDIT / ADD LEAD (SLIDE-IN DRAWER) ================= */}
        {showAddDrawer && (<div className="lead-drawer-overlay" onClick={() => setShowAddDrawer(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>Update Lead</h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowAddDrawer(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveLead} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="lead-drawer-body">
                  <div className="drawer-lead-title">
                    {editingLead ? `${editingLead.name || "Lead"} Details` : "Add Lead Details"}
                  </div>

                  {/* Row 1: Name | Email */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="Name" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                    <input type="email" className="lead-form-input" placeholder="Email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                  </div>

                  {/* Row 2: Mobile | Alternate Mobile */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="Mobile" value={formContact} onChange={(e) => setFormContact(e.target.value)} required/>
                    <input type="text" className="lead-form-input" placeholder="Alternate Mobile" value={formAltContact} onChange={(e) => setFormAltContact(e.target.value)}/>
                  </div>

                  {/* Row 3: Select Grade | Select Location Preference for College */}
                  <div className="lead-form-row-2">
                    <Select value={formGrade ? { value: formGrade, label: formGrade } : null} onChange={(opt) => setFormGrade(opt ? opt.value : "")} options={[
                { value: "10th", label: "10th" },
                { value: "11th", label: "11th" },
                { value: "12th", label: "12th" },
                { value: "12th Pass", label: "12th Pass" },
                { value: "Graduate", label: "Graduate" },
                { value: "Other", label: "Other" },
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Grade" isClearable/>
                    <Select value={formLocationPref ? { value: formLocationPref, label: formLocationPref } : null} onChange={(opt) => setFormLocationPref(opt ? opt.value : "")} options={[
                { value: "Delhi", label: "Delhi" },
                { value: "Mumbai", label: "Mumbai" },
                { value: "Bangalore", label: "Bangalore" },
                { value: "Pune", label: "Pune" },
                { value: "Ahmedabad", label: "Ahmedabad" },
                { value: "Kolkata", label: "Kolkata" },
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Location Preference for College" isClearable/>
                  </div>

                  {/* Row 4: Select Course Preparing for | Preparing for */}
                  <div className="lead-form-row-2">
                    <Select value={formCoursePrep ? { value: formCoursePrep, label: formCoursePrep } : null} onChange={(opt) => setFormCoursePrep(opt ? opt.value : "")} options={[
                { value: "NID", label: "NID" },
                { value: "NIFT", label: "NIFT" },
                { value: "UCEED", label: "UCEED" },
                { value: "CEED", label: "CEED" },
                { value: "NATA", label: "NATA" },
                { value: "JEE B.Arch", label: "JEE B.Arch" },
                { value: "Fine Arts", label: "Fine Arts" },
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Course Preparing for" isClearable/>
                    <input type="text" className="lead-form-input" placeholder="Preparing for" value={formPreparingFor} onChange={(e) => setFormPreparingFor(e.target.value)}/>
                  </div>

                  {/* Row 5: State | City */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="State" value={formState} onChange={(e) => setFormState(e.target.value)}/>
                    <input type="text" className="lead-form-input" placeholder="City" value={formCity} onChange={(e) => setFormCity(e.target.value)}/>
                  </div>

                  {/* Row 6: Source | Campaign */}
                  <div className="lead-form-row-2">
                    <Select value={formUtmSource ? { value: formUtmSource, label: formUtmSource } : { value: "Website", label: "Website" }} onChange={(opt) => setFormUtmSource(opt ? opt.value : "Website")} options={[
                { value: "Website", label: "Website" },
                { value: "Google", label: "Google" },
                { value: "Facebook", label: "Facebook" },
                { value: "Instagram", label: "Instagram" },
                ...sourcesList.filter((s) => !["Website", "Google", "Facebook", "Instagram"].includes(s)).map((src) => ({ value: src, label: src })),
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Source"/>
                    <input type="text" className="lead-form-input" placeholder="scholarship-test" value={formUtmCampaign} onChange={(e) => setFormUtmCampaign(e.target.value)}/>
                  </div>

                  {/* Row 7: Course | Centre */}
                  <div className="lead-form-row-2">
                    <Select value={formCourse ? { value: formCourse, label: formCourse } : null} onChange={(opt) => setFormCourse(opt ? opt.value : "")} options={[
                { value: "NID/CEED (M.Des)", label: "NID/CEED (M.Des)" },
                { value: "NIFT (B.Des)", label: "NIFT (B.Des)" },
                { value: "NATA / JEE B.Arch", label: "NATA / JEE B.Arch" },
                { value: "UCEED (B.Des)", label: "UCEED (B.Des)" },
                ...coursesList.filter((c) => !["NID/CEED (M.Des)", "NIFT (B.Des)", "NATA / JEE B.Arch", "UCEED (B.Des)"].includes(c)).map((c) => ({ value: c, label: c })),
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Course" isClearable/>
                    <Select value={formCentre ? { value: formCentre, label: formCentre } : null} onChange={(opt) => setFormCentre(opt ? opt.value : "")} options={[
                { value: "South Extension", label: "South Extension" },
                { value: "Janakpuri", label: "Janakpuri" },
                { value: "Hauz Khas", label: "Hauz Khas" },
                { value: "Pitampura", label: "Pitampura" },
                { value: "Lucknow", label: "Lucknow" },
                { value: "Patna", label: "Patna" },
                { value: "Bengaluru", label: "Bengaluru" },
                ...centresList.filter((ct) => !["South Extension", "Janakpuri", "Hauz Khas", "Pitampura", "Lucknow", "Patna", "Bengaluru"].includes(ct)).map((ct) => ({ value: ct, label: ct })),
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Centre" isClearable/>
                  </div>

                  {/* Row 8: Location | Verified Status */}
                  <div className="lead-form-row-2">
                    <input type="text" className="lead-form-input" placeholder="Location" value={formLocation} onChange={(e) => setFormLocation(e.target.value)}/>
                    <Select value={{
                value: formVerified,
                label: formVerified === "1" ? "Verified" : "Unverified",
            }} onChange={(opt) => setFormVerified(opt ? opt.value : "0")} options={[
                { value: "0", label: "Unverified" },
                { value: "1", label: "Verified" },
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  {/* Row 9: Fees Budget */}
                  <div>
                    <Select value={formFeeBudget ? { value: formFeeBudget, label: formFeeBudget } : null} onChange={(opt) => setFormFeeBudget(opt ? opt.value : "")} options={[
                { value: "Below 25K", label: "Below 25K" },
                { value: "25K - 50K", label: "25K - 50K" },
                { value: "50K - 1 Lakh", label: "50K - 1 Lakh" },
                { value: "Above 1 Lakh", label: "Above 1 Lakh" },
            ]} styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Fees Budget" isClearable/>
                  </div>

                  {/* Row 10: Remarks */}
                  <div>
                    <textarea rows={3} className="lead-form-textarea" placeholder="Remarks" value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)}/>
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

        {/* ================= MODAL 4: IMPORT CSV ================= */}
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
                  Upload a CSV file containing scholarship-test records. Supported columns: <code>Name, Mobile, Email, City, State, Remarks</code>.
                </p>
                <input type="file" accept=".csv" style={{ fontSize: "13px" }}/>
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
                <button type="button" onClick={() => {
                alert("CSV Import simulated successfully!");
                setShowImportModal(false);
                fetchLeads();
            }} style={{
                padding: "6px 18px",
                fontSize: "12px",
                fontWeight: 600,
                border: "none",
                background: "#00a65a",
                color: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                  Import Leads
                </button>
              </div>
            </div>
          </div>)}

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
export default ScholarshipTestPage;
