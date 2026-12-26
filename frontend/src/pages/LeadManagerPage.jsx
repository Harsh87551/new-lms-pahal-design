import React, { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { PlusSquare, Upload, MoreVertical, Save, Clock, CheckCircle, X, } from "lucide-react";
import LeadImportDrawer from "../components/common/LeadImportDrawer";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker, { getTodayFormatted } from "../components/common/CustomDatePicker";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import Select, { components, } from "react-select";
import CreatableSelect from "react-select/creatable";
import "./LeadManagerPage.css";
import "./CollegeLeadsPage.css";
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
        justifyContent: "flex-start",
        flexWrap: "nowrap",
        overflow: "hidden",
    }),
    input: (base, state) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "12px",
        color: "#334155",
        flex: state.hasValue && !state.selectProps.inputValue ? "0 0 2px" : "1 1 auto",
        minWidth: "2px",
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
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e2e8f0",
        minWidth: "200px",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "240px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "12px",
        borderRadius: "4px",
        margin: "1px 0",
        padding: "6px 8px",
        cursor: "pointer",
        backgroundColor: state.isSelected
            ? "#f0f9ff"
            : state.isFocused
                ? "#f1f5f9"
                : "transparent",
        color: state.isSelected ? "#0369a1" : "#1e293b",
        "&:active": {
            backgroundColor: state.isSelected ? "#e0f2fe" : "#f1f5f9",
        },
    }),
};
const quickAssignSelectStyles = {
    container: (base) => ({
        ...base,
        display: "inline-block",
        width: "260px",
        verticalAlign: "middle",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "28px",
        height: "28px",
        borderRadius: "3px",
        borderColor: state.isFocused ? "#2563eb" : "#CCC",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(37, 99, 235, 0.15)" : "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
    }),
    valueContainer: (base) => ({
        ...base,
        height: "28px",
        padding: "0 6px",
    }),
    input: (base) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "12px",
        color: "#333",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#333",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#777",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "28px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "2px 4px",
        color: "#666",
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "2px",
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
const drawerSelectStyles = {
    container: (base) => ({
        ...base,
        width: "100%",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "34px",
        height: "34px",
        borderRadius: "4px",
        borderColor: state.isFocused ? "#2563eb" : "#ccc",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(37, 99, 235, 0.15)" : "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#2563eb" : "#999",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "34px",
        padding: "0 8px",
    }),
    input: (base) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "12px",
        color: "#333",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#333",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#888",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "34px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "4px 6px",
        color: "#666",
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "4px",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: "12px",
        borderRadius: "4px",
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        border: "1px solid #e0e0e0",
        zIndex: 99999,
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "200px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "12px",
        borderRadius: "3px",
        margin: "1px 0",
        padding: "6px 8px",
        backgroundColor: state.isSelected ? "#0284c7" : state.isFocused ? "#f0f9ff" : "transparent",
        color: state.isSelected ? "#ffffff" : "#333",
        cursor: "pointer",
    }),
};
const toISODate = (val) => {
    if (!val || typeof val !== "string") return undefined;
    const trimmed = val.trim();
    if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
        const [d, m, y] = trimmed.split("-");
        return `${y}-${m}-${d}`;
    }
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
        const [d, m, y] = trimmed.split("/");
        return `${y}-${m}-${d}`;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        return trimmed.slice(0, 10);
    }
    return trimmed || undefined;
};

const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};
const LeadManagerPage = () => {
    const { user, isImpersonating } = useAuth();
    const userRole = (user?.role || "").toLowerCase();
    const userDesig = (user?.designation || "").toLowerCase();
    const userType = (user?.type || "").toLowerCase();
    const isSuperAdmin = (Number(user?.admin) === 1 ||
        userDesig.includes("super admin") ||
        userDesig.includes("superadmin") ||
        userRole.includes("super admin") ||
        userRole.includes("superadmin") ||
        userType === "admin" ||
        userRole === "admin") &&
        !isImpersonating &&
        userType !== "college" &&
        userDesig !== "college";
    const [searchParams] = useSearchParams();
    const urlMessage = searchParams.get("message");
    const [loginAlert, setLoginAlert] = useState(urlMessage || null);
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(100);
    const [total, setTotal] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    const [newAssignee, setNewAssignee] = useState("");
    // Dynamic Metadata from MySQL
    const [coursesList, setCoursesList] = useState([]);
    const [centresList, setCentresList] = useState([]);
    const [stagesList, setStagesList] = useState([]);
    const [subStagesList, setSubStagesList] = useState([]);
    const [ownersList, setOwnersList] = useState([]);
    const [sourcesList, setSourcesList] = useState([]);
    const quickOwnerOptions = [
        { value: "", label: "Select Counselor" },
        ...ownersList.map((ow) => ({ value: String(ow.id), label: ow.name })),
    ];
    const drawerCourseOptions = [
        { value: "", label: "Select Course" },
        ...coursesList.map((c) => ({ value: c, label: c })),
    ];
    const drawerCentreOptions = [
        { value: "", label: "Select Centre" },
        ...centresList.map((b) => ({ value: b, label: b })),
    ];
    const drawerSourceOptions = [
        { value: "Website", label: "Website" },
        ...sourcesList.filter((s) => s !== "Website").map((s) => ({ value: s, label: s })),
    ];
    const defaultStages = ["Untouched", "Fresh Lead", "Cold", "Warm", "Hot", "Closed"];
    const allStages = Array.from(new Set([...stagesList, ...defaultStages]));
    const filterStageOptions = allStages.map((st) => ({ value: st, label: st }));
    const drawerStageOptions = allStages.map((st) => ({ value: st, label: st }));
    const filterOwnerOptions = ownersList.map((ow) => ({
        value: String(ow.id),
        label: ow.name,
    }));
    const defaultSources = ["Website", "JustDial", "Sulekha", "Facebook", "Google", "Walk-in"];
    const allSources = Array.from(new Set([...sourcesList, ...defaultSources]));
    const filterSourceOptions = allSources.map((s) => ({ value: s, label: s }));
    const filterCampaignOptions = [
        { value: "work-with-us", label: "Work With Us" },
        { value: "contact-us", label: "Contact Us" },
        { value: "interest-form", label: "Interested in Form" },
        { value: "partner-with-us", label: "Partner With Us" },
        { value: "scholarship-test", label: "Scholarship Test" },
    ];
    const drawerCampaignOptions = filterCampaignOptions;
    const drawerSubStageOptions = [
        { value: "", label: "Select Sub Stage" },
        ...subStagesList.map((sst) => ({ value: sst, label: sst })),
    ];
    const drawerOwnerOptions = [
        { value: "", label: "Select Counselor" },
        ...ownersList.map((ow) => ({ value: String(ow.id), label: ow.name })),
    ];
    const initialCampaign = searchParams.get("campaign") || searchParams.get("utm_campaign") || searchParams.get("utm_campaign[]") || "";
    const initialStageParam = searchParams.get("status") || searchParams.get("stage") || searchParams.get("leadStage") || "";
    const initialSourceParam = searchParams.get("source") || searchParams.get("utm_source") || "";
    const initialStart = searchParams.get("startDate") || searchParams.get("from");
    const initialEnd = searchParams.get("endDate") || searchParams.get("to");
    const navigate = useNavigate();
    // Filter Bar state matching User Screenshot
    const [startDate, setStartDate] = useState(initialStart || "01-01-2025");
    const [endDate, setEndDate] = useState(initialEnd || getTodayFormatted());
    // Filter Dropdown selections (multi-select arrays)
    const [selectedLeadStatuses, setSelectedLeadStatuses] = useState(() => {
        if (initialStageParam && initialStageParam.trim()) {
            return initialStageParam.split(",").map((s) => s.trim()).filter(Boolean);
        }
        return [];
    });
    const [selectedAssignIds, setSelectedAssignIds] = useState([]);
    const [selectedSources, setSelectedSources] = useState(() => {
        if (initialSourceParam && initialSourceParam.trim()) {
            return initialSourceParam.split(",").map((s) => s.trim()).filter(Boolean);
        }
        return [];
    });

    const [selectedCampaigns, setSelectedCampaigns] = useState(() => {
        if (initialCampaign && initialCampaign.trim()) {
            return [initialCampaign.trim()];
        }
        return [];
    });
    // 3-Dots Dropdown & Drawers State
    const [activeMenuId, setActiveMenuId] = useState(null);
    // Side Slide Drawer State
    const [showDrawer, setShowDrawer] = useState(false);
    const [drawerMode, setDrawerMode] = useState("add");
    const [editingLead, setEditingLead] = useState(null);
    // Form State for Full Lead Add/Edit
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
    const [formSource, setFormSource] = useState("");
    const [formCampaign, setFormCampaign] = useState("");
    const [formLeadStage, setFormLeadStage] = useState("");
    const [formLeadSubStage, setFormLeadSubStage] = useState("");
    const [formCourse, setFormCourse] = useState("");
    const [formCentre, setFormCentre] = useState("");
    const [formOwner, setFormOwner] = useState("");
    const [formVerify, setFormVerify] = useState("");
    const [formFeeBudget, setFormFeeBudget] = useState("");
    const [formLocation, setFormLocation] = useState("");
    const [formRemarks, setFormRemarks] = useState("");
    // Quick Stage / Reassign state inside Drawer
    const [stageFollowup1, setStageFollowup1] = useState(getTodayString());
    const [stageFollowup2, setStageFollowup2] = useState("");
    // Import Leads state
    const [showImportDrawer, setShowImportDrawer] = useState(false);
    // Popup Modal for Alloted College or Lead History
    const [popupInfo, setPopupInfo] = useState(null);
    // College Allotment Modal state
    const [availableColleges, setAvailableColleges] = useState([
        { id: 21, name: "Nalanda College" },
        { id: 22, name: "The Design Village Noida" },
        { id: 23, name: "World University of Design" },
        { id: 24, name: "FLAME University" },
        { id: 25, name: "KRMU, Gurugram" },
    ]);
    const [editingCollegeLead, setEditingCollegeLead] = useState(null);
    const [modalSelectedColleges, setModalSelectedColleges] = useState([]);
    const [updatingCollege, setUpdatingCollege] = useState(false);
    const [collegeSearch, setCollegeSearch] = useState("");
    // Load dynamic metadata from MySQL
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
                        setOwnersList(u.map((item) => ({
                            id: String(item.ID || item.id),
                            name: item.name || item.username,
                        })));
                    }
                }
            }
            catch (err) {
                console.error("Error loading dropdown metadata:", err);
            }
        };
        loadMetadata();
    }, []);
    // Fetch Leads from MySQL database
    const fetchLeads = async (overrideLeadStatuses, overrideSources) => {
        setLoading(true);
        const activeLeadStatuses = Array.isArray(overrideLeadStatuses) ? overrideLeadStatuses : selectedLeadStatuses;
        const activeSources = Array.isArray(overrideSources) ? overrideSources : selectedSources;
        try {
            const res = await crmAPI.getLeadsManager({
                startDate: toISODate(startDate),
                endDate: toISODate(endDate),
                leadStage: activeLeadStatuses.length > 0 ? activeLeadStatuses.join(",") : undefined,
                owner: selectedAssignIds.length > 0 ? selectedAssignIds.join(",") : undefined,
                source: activeSources.length > 0 ? activeSources.join(",") : undefined,
                campaign: selectedCampaigns.length > 0 ? selectedCampaigns.join(",") : undefined,
                page,
                limit: pageSize,
            });
            if (res.data.success) {
                setLeads(res.data.leads || []);
                setTotal(res.data.total || 0);
                if (Array.isArray(res.data.colleges) && res.data.colleges.length > 0) {
                    setAvailableColleges(res.data.colleges.map((c) => ({ id: c.id, name: c.name })));
                }
            }
        }
        catch (e) {
            console.error("Failed to fetch leads dynamically:", e);
        }
        finally {
            setLoading(false);
        }
    };
    const isFirstPageEffect = useRef(true);
    useEffect(() => {
        const nextStatuses = initialStageParam && initialStageParam.trim()
            ? initialStageParam.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        const nextSources = initialSourceParam && initialSourceParam.trim()
            ? initialSourceParam.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        setSelectedLeadStatuses(nextStatuses);
        setSelectedSources(nextSources);
        if (page !== 1) {
            setPage(1);
        } else {
            fetchLeads(nextStatuses, nextSources);
        }
    }, [initialStageParam, initialSourceParam]);
    useEffect(() => {
        if (isFirstPageEffect.current) {
            isFirstPageEffect.current = false;
            return;
        }
        fetchLeads();
    }, [page]);
    const handleApplyFilters = (e) => {
        if (e)
            e.preventDefault();
        setPage(1);
        fetchLeads();
    };
    const handleEmptyTable = async () => {
        const agree = await showConfirm("Are you sure to empty this data table?", {
            title: "Empty Table",
            confirmButtonText: "Yes, Empty",
            isDanger: true,
        });
        if (agree) {
            setLeads([]);
            setTotal(0);
            showSuccess("Lead Details table emptied.");
        }
    };
    // Export Data to CSV matching PHP behavior
    const handleExportData = () => {
        if (leads.length === 0) {
            alert("No records to export!");
            return;
        }
        const headers = [
            "ID",
            "Registered Name",
            "Registered Email",
            "Mobile No",
            "State",
            "City",
            "Source",
            "Created ON",
            "Lead Stage",
        ];
        const rows = leads.map((l) => [
            l.ID,
            `"${(l.name || "").replace(/"/g, '""')}"`,
            `"${l.email || ""}"`,
            `"${l.contact || ""}"`,
            `"${l.state || ""}"`,
            `"${l.city || ""}"`,
            `"${l.utm_source || ""}"`,
            `"${l.createdon || l.rd || ""}"`,
            `"${l.leadstatus || ""}"`,
        ]);
        const csvContent = "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Lead_Details_${startDate}_to_${endDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    // Select all checkboxes handler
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
    // Action handlers matching PHP reference
    const handleBulkAction = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select items first!");
            return;
        }
        if (action === "Delete") {
            const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected record(s)?`, {
                title: "Confirm Delete",
                confirmButtonText: "Yes, Delete",
                isDanger: true,
            });
            if (!confirmed)
                return;
        }
        else if (action === "ON") {
            const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} selected lead(s) as Active (Touched)?`, {
                title: "Confirm Activation",
                confirmButtonText: "Yes, Mark Active",
                isDanger: false,
            });
            if (!confirmed)
                return;
        }
        else if (action === "OFF") {
            const confirmed = await showConfirm(`Are you sure you want to mark ${selectedIds.length} selected lead(s) as Inactive (Untouched)?`, {
                title: "Confirm Deactivation",
                confirmButtonText: "Yes, Mark Inactive",
                isDanger: true,
            });
            if (!confirmed)
                return;
        }
        else if (action === "Assigned") {
            const confirmed = await showConfirm(`Are you sure you want to assign counselor to ${selectedIds.length} selected lead(s)?`, {
                title: "Confirm Assignment",
                confirmButtonText: "Yes, Assign",
                isDanger: false,
            });
            if (!confirmed)
                return;
        }
        try {
            await crmAPI.bulkLeads(selectedIds, action, newAssignee);
            const actionLabel = action === "Delete"
                ? "deleted"
                : action === "ON"
                    ? "marked as Active (Touched)"
                    : action === "OFF"
                        ? "marked as Inactive (Untouched)"
                        : "updated";
            showSuccess(`Lead Details ${actionLabel} successfully.`);
            setSelectedIds([]);
            fetchLeads();
        }
        catch (err) {
            showError(err.response?.data?.message || "Operation failed.");
        }
    };
    const handleAssignCounselorSubmit = async (e) => {
        e.preventDefault();
        if (selectedIds.length === 0) {
            alert("Please select leads from the table first!");
            return;
        }
        if (!newAssignee) {
            alert("Please select a counselor to assign!");
            return;
        }
        await handleBulkAction("Assigned");
    };
    // Open Slide Drawer for Add, Edit, Change Lead Stage, or Lead Re Assigned
    const openAddDrawer = () => {
        setDrawerMode("add");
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
        setFormCampaign("");
        setFormLeadStage("Untouched");
        setFormLeadSubStage("");
        setFormCourse("");
        setFormCentre("");
        setFormOwner("");
        setFormVerify("Verified");
        setFormFeeBudget("");
        setFormLocation("");
        setFormRemarks("");
        setShowDrawer(true);
    };
    const openEditDrawer = (mode, lead) => {
        setDrawerMode(mode);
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
        setFormCampaign(lead.utm_campaign || "");
        setFormLeadStage(lead.leadstatus || "Untouched");
        setFormLeadSubStage(lead.leadsubstage || "");
        setFormCourse(lead.course || "");
        setFormCentre(lead.centre || "");
        setFormOwner(lead.owner || lead.assignid || "");
        setFormVerify(lead.verified === 1 ? "Verified" : "Unverified");
        setFormFeeBudget(lead.fee_budget || "");
        setFormLocation(lead.location || "");
        setFormRemarks(mode === "edit" ? (lead.remarks || "") : "");
        setStageFollowup1(getTodayString());
        setStageFollowup2("");
        setShowDrawer(true);
        setActiveMenuId(null);
    };
    const handleSaveDrawerLead = async (e) => {
        e.preventDefault();
        if (drawerMode === "add" && (!formName.trim() || !formMobile.trim())) {
            alert("Registered Name and Mobile No are required!");
            return;
        }
        try {
            if (drawerMode === "add") {
                await crmAPI.createLead({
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
                    utm_campaign: formCampaign.trim(),
                    leadstatus: formLeadStage || "Untouched",
                    leadsubstage: formLeadSubStage,
                    course: formCourse || formCoursePrep,
                    centre: formCentre,
                    owner: formOwner,
                    verified: formVerify === "Verified" ? 1 : 0,
                    fee_budget: formFeeBudget,
                    location: formLocation.trim(),
                    remarks: formRemarks.trim(),
                });
                alert("New Lead added successfully!");
            }
            else if (editingLead) {
                let payload = {};
                if (drawerMode === "edit") {
                    payload = {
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
                        utm_source: formSource,
                        utm_campaign: formCampaign.trim(),
                        leadstatus: formLeadStage,
                        leadsubstage: formLeadSubStage,
                        course: formCourse,
                        centre: formCentre,
                        owner: formOwner,
                        verified: formVerify === "Verified" ? 1 : 0,
                        fee_budget: formFeeBudget,
                        location: formLocation.trim(),
                        remarks: formRemarks.trim(),
                    };
                }
                else if (drawerMode === "changestate") {
                    payload = {
                        leadstatus: formLeadStage,
                        leadsubstage: formLeadSubStage,
                        owner: formOwner || editingLead.owner,
                        remarks: formRemarks.trim() || editingLead.remarks,
                    };
                }
                else if (drawerMode === "owner") {
                    payload = {
                        owner: formOwner,
                        assignid: formOwner,
                        remarks: formRemarks.trim() || editingLead.remarks,
                    };
                }
                await crmAPI.updateLead(editingLead.ID, payload);
                alert("Lead updated successfully!");
            }
            setShowDrawer(false);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save lead.");
        }
    };
    // Close action menus on outside click
    useEffect(() => {
        const handleWindowClick = (e) => {
            const target = e.target;
            if (!target.closest(".dots-menu")) {
                setActiveMenuId(null);
            }
        };
        window.addEventListener("click", handleWindowClick);
        return () => window.removeEventListener("click", handleWindowClick);
    }, []);
    const totalPages = Math.ceil(total / pageSize) || 1;
    // Format timestamp into 2 lines matching Screenshot
    const renderCreatedOn = (createdStr, rdStr) => {
        const val = (createdStr || rdStr || "").trim();
        if (!val)
            return "";
        // Check if string ends with AM or PM (e.g., "30/09/2026, 07:44:15 PM" or "30/09/2026 07:44:15 PM")
        const match = val.match(/^(.*?[\d:]+)\s+(AM|PM)$/i);
        if (match) {
            return (<>
          <span>{match[1].trim()}</span>
          <br />
          <span>{match[2].toUpperCase()}</span>
        </>);
        }
        const parts = val.split(",");
        if (parts.length >= 2) {
            return (<>
          <span>{parts[0].trim()},</span>
          <br />
          <span>{parts.slice(1).join(",").trim()}</span>
        </>);
        }
        return val;
    };
    return (<AdminLayout title="Lead Details" subtitle="Manage, filter, and track all incoming student leads, conversion stages, campaigns, and center allocations." pageName="Lead Details" onEmptyTable={handleEmptyTable} onExportData={handleExportData}>
      <div className="content-wrapper">
        {/* Top-Right Login Alert matching Screenshot 2 */}
        {loginAlert && (<div style={{
                position: "fixed",
                top: "10px",
                right: "20px",
                zIndex: 99999,
                backgroundColor: "#000000",
                color: "#00ff66",
                padding: "8px 16px",
                borderRadius: "4px",
                boxShadow: "0 4px 15px rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.2px",
            }}>
            <CheckCircle size={15} style={{ color: "#00ff66" }}/>
            <span>Alert: {loginAlert}</span>
            <X size={14} style={{ cursor: "pointer", marginLeft: "10px", color: "#ffffff" }} onClick={() => setLoginAlert(null)}/>
          </div>)}

        <section className="content" style={{ paddingTop: "0px" }}>
          <div className="row">
            <div className="col-xs-12">
              <div className="nav-tabs-custom">
                <div className="tab-content">
                  {/* Dynamic Filter Card matching Screenshot */}
                  <form onSubmit={handleApplyFilters}>
                    <div className="filter-card-exact">
                      <div className="filter-grid-exact">
                        {/* Start Date */}
                        <div className="floating-field-exact" style={{ flex: "0 0 135px", minWidth: "135px" }}>
                          <label>Start Date</label>
                          <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="01-01-2025"/>
                        </div>

                        {/* End Date */}
                        <div className="floating-field-exact" style={{ flex: "0 0 135px", minWidth: "135px" }}>
                          <label>End Date</label>
                          <CustomDatePicker value={endDate} onChange={setEndDate} placeholder={getTodayFormatted()}/>
                        </div>

                        {/* Lead Stage Dropdown */}
                        <div className="floating-field-exact" style={{ flex: "1 1 200px", minWidth: "180px" }}>
                          <label>Lead Stage</label>
                          <Select isMulti closeMenuOnSelect={false} hideSelectedOptions={false} isClearable classNamePrefix="filter-select" options={filterStageOptions} value={filterStageOptions.filter((opt) => selectedLeadStatuses.includes(opt.value))} onChange={(selectedOptions) => {
            setSelectedLeadStatuses((selectedOptions || []).map((opt) => opt.value));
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
            setSelectedAssignIds((selectedOptions || []).map((opt) => opt.value));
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
            setSelectedSources((selectedOptions || []).map((opt) => opt.value));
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
            setSelectedCampaigns((selectedOptions || []).map((opt) => opt.value));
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
                    </div>
                  </form>

                  {/* Toolbar Row matching Screenshot: Left count, Center pagination, Right Add & Import */}
                  <div className="toolbar-row-exact" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "nowrap", gap: "10px" }}>
                    <div className="toolbar-left-exact" style={{ display: "flex", alignItems: "center", minHeight: "32px", flexShrink: 0 }}>
                      <div>
                        <span className="all-records-text" style={{ fontWeight: 700, fontSize: "13px" }}>All Records :</span>{" "}
                        <span className="all-records-count" style={{ fontWeight: 600, fontSize: "13px" }}>{total}</span>
                      </div>
                    </div>

                    <div className="toolbar-center-exact" style={{ overflowX: "auto" }}>
                      <div className="pagination-exact">
                        <span className={page === 1 ? "disabled" : ""} onClick={() => page > 1 && setPage(page - 1)}>
                          &laquo;
                        </span>
                        {Array.from({ length: Math.min(23, totalPages) }, (_, i) => i + 1).map((p) => (
                          <span key={p} className={p === page ? "current" : ""} onClick={() => setPage(p)}>
                            {p}
                          </span>
                        ))}
                        {totalPages > 24 && <span>...</span>}
                        {totalPages > 24 && (
                          <span className={totalPages - 1 === page ? "current" : ""} onClick={() => setPage(totalPages - 1)}>
                            {totalPages - 1}
                          </span>
                        )}
                        {totalPages > 23 && (
                          <span className={totalPages === page ? "current" : ""} onClick={() => setPage(totalPages)}>
                            {totalPages}
                          </span>
                        )}
                        <span className={page >= totalPages ? "disabled" : ""} onClick={() => page < totalPages && setPage(page + 1)}>
                          &raquo;
                        </span>
                      </div>
                    </div>

                    <div className="toolbar-right-exact" style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                      <button type="button" className="btn-add-exact" onClick={openAddDrawer}>
                        <PlusSquare size={13}/> Add
                      </button>
                      <button type="button" className="btn-import-exact" onClick={() => setShowImportDrawer(true)}>
                        <Upload size={13}/> IMPORT
                      </button>
                    </div>
                  </div>

                  {/* Counselor Assign Row (Left) & Bulk Action Buttons (Right) */}
                  {(isSuperAdmin || selectedIds.length > 0) && (
                    <div style={{ padding: "4px 0 10px 0", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                      {isSuperAdmin ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span>Assigned Counselor :</span>
                          <Select classNamePrefix="lead-assign-select" options={quickOwnerOptions} value={quickOwnerOptions.find((opt) => opt.value === String(newAssignee)) || quickOwnerOptions[0]} onChange={(opt) => setNewAssignee(opt ? opt.value : "")} isSearchable placeholder="Select" styles={quickAssignSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                          <input type="button" name="action" value="Assigned" onClick={handleAssignCounselorSubmit} style={{ height: "28px", cursor: "pointer", padding: "0 12px", borderRadius: "3px", border: "1px solid #ccc", background: "#f5f5f5" }}/>
                        </div>
                      ) : <div />}

                      {selectedIds.length > 0 && (
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginLeft: "auto" }}>
                          <span style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                            {selectedIds.length} Selected:
                          </span>
                          <button type="button" onClick={() => handleBulkAction("Delete")} style={{ background: "#FF0000", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FFFFFF", fontWeight: 500, borderRadius: "3px", fontSize: "12px" }}>
                            Delete
                          </button>
                          <button type="button" onClick={() => handleBulkAction("ON")} style={{ background: "#FFF", border: "1px solid #009966", cursor: "pointer", padding: "4px 12px", color: "#009966", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#009966", display: "inline-block" }}></span> Touched
                          </button>
                          <button type="button" onClick={() => handleBulkAction("OFF")} style={{ background: "#FFF", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FF0000", borderRadius: "3px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#FF0000", display: "inline-block" }}></span> Untouched
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Data Table matching User Screenshot exactly */}
                  <div style={{ overflowX: "auto" }}>
                    {loading ? (<div style={{ textAlign: "center", padding: "50px", color: "#666" }}>
                        Loading Lead Details from MySQL database...
                      </div>) : leads.length === 0 ? (<div className="nodata" style={{ textAlign: "center", paddingTop: "100px", paddingBottom: "50px" }}>
                        <p style={{ fontSize: "15px", color: "#777" }}>No lead records available.</p>
                      </div>) : (<table width="100%" border={0} cellPadding={0} cellSpacing={0} align="center" id="tblData" className="lead-table">
                        <thead>
                          <tr className="theader">
                            <td className="col-sn" style={{ width: "55px", textAlign: "center" }}>SN</td>
                            <td className="col-check" style={{ width: "40px", textAlign: "center" }}>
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
                const isUntouched = String(row.status) === "0" || !row.status || row.leadstatus === "Untouched";
                const snNumber = total - (page - 1) * pageSize - idx;
                return (<tr key={row.ID} className={`tcontent ${isUntouched ? "untouched" : "touched"}`}>
                                <td className="col-sn" style={{ width: "55px", textAlign: "center", position: "relative" }}>
                                  <span
                                    className="cv-row-status-strip"
                                    style={{
                                      position: "absolute",
                                      left: 0,
                                      top: "4px",
                                      bottom: "4px",
                                      width: "4px",
                                      borderRadius: "0 3px 3px 0",
                                      backgroundColor: isUntouched ? "#ef4444" : "#10b981",
                                      display: "block",
                                    }}
                                    title={isUntouched ? "Status: Untouched" : "Status: Touched"}
                                  />
                                  <b title={row.utm_campaign || ""}>{snNumber}</b>
                                </td>
                                <td className="col-check" style={{ width: "40px", textAlign: "center" }}>
                                  <input type="checkbox" className="td cv-checkbox" checked={selectedIds.includes(row.ID)} onChange={() => toggleSelect(row.ID)} style={{ cursor: "pointer" }}/>
                                </td>
                                <td className="col-name">
                                  <a
                                    className="lead-name-link"
                                    onClick={() =>
                                      navigate(`/lead_history?id=${row.ID}`, {
                                        state: {
                                          from: "/lead-details",
                                          leadIds: leads.map((l) => l.ID),
                                        },
                                      })
                                    }
                                    title="Open Lead History & Report"
                                  >
                                    {row.name || "N/A"}
                                  </a>
                                  {(() => {
                                    const stageText = `${row.leadstatus || (isUntouched ? "Untouched" : "Touched")} ${row.leadsubstage || ""}`.trim();
                                    const lower = stageText.toLowerCase();
                                    const stageColor = lower.includes("untouched")
                                      ? "#dc2626"
                                      : lower.includes("hot")
                                        ? "#ea580c"
                                        : lower.includes("warm")
                                          ? "#d97706"
                                          : lower.includes("cold")
                                            ? "#0284c7"
                                            : lower.includes("not reachable") || lower.includes("not interested")
                                              ? "#64748b"
                                              : isUntouched
                                                ? "#dc2626"
                                                : "#16a34a";
                                    return (
                                      <sup className="lead-stage-text" style={{ color: stageColor }}>
                                        {stageText}
                                      </sup>
                                    );
                                  })()}
                                  {Number(row.lead_count || 1) > 1 && (
                                    <span
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigate(`/lead_history?id=${row.ID}`, {
                                          state: {
                                            from: "/lead-details",
                                            leadIds: leads.map((l) => l.ID),
                                          },
                                        });
                                      }}
                                      title={`${row.lead_count} leads submitted by this person. Click to view all in Lead History.`}
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        marginLeft: "6px",
                                        padding: "1px 7px",
                                        borderRadius: "999px",
                                        fontSize: "11px",
                                        fontWeight: 700,
                                        background: "#eff6ff",
                                        color: "#1d4ed8",
                                        border: "1px solid #bfdbfe",
                                        cursor: "pointer",
                                        verticalAlign: "middle",
                                      }}
                                    >
                                      {row.lead_count} Leads
                                    </span>
                                  )}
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
                                        onClick={() => {
                                          setEditingCollegeLead(row);
                                          setCollegeSearch("");
                                          setModalSelectedColleges(
                                            (row.collegelist || "")
                                              .split(",")
                                              .map((s) => s.trim())
                                              .filter(Boolean)
                                          );
                                        }}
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
                                  <a href={row.contact ? `https://api.whatsapp.com/send?phone=91${String(row.contact).replace(/\D/g, '')}` : "#"} target="_blank" rel="noopener noreferrer" title="Send WhatsApp Message" style={{ textDecoration: "none" }}>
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
                                  {renderCreatedOn(row.createdon, row.rd)}
                                </td>
                                <td className="col-action">
                                  <div className="dots-menu left" onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(activeMenuId === row.ID ? null : row.ID);
                    }}>
                                    <MoreVertical size={14} style={{ cursor: "pointer" }}/>
                                    {activeMenuId === row.ID && (<div className="dropdown-menu-actions">
                                        <a onClick={() => navigate(`/lead_history?id=${row.ID}`, { state: { from: "/lead-details", leadIds: leads.map((l) => l.ID) } })}>
                                          View Lead History
                                        </a>
                                        <a onClick={() => openEditDrawer("edit", row)}>
                                          Edit
                                        </a>
                                        <a onClick={() => openEditDrawer("changestate", row)}>
                                          Change Lead Stage
                                        </a>
                                        <a onClick={() => openEditDrawer("owner", row)}>
                                          Lead Re Assigned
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
              </div>
            </div>
          </div>
        </section>

        {/* Side Slide Drawer for Editing & Adding Leads */}
        {showDrawer && (<div className="lead-drawer-overlay" onClick={() => setShowDrawer(false)}>
            <div className="lead-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="lead-drawer-header">
                <h3>
                  {drawerMode === "add"
                ? "Add New Lead"
                : drawerMode === "edit"
                    ? `Edit Lead: ${formName}`
                    : drawerMode === "changestate"
                        ? "Change Lead Stage"
                        : "Lead Re Assigned"}
                </h3>
                <button type="button" className="lead-drawer-close" onClick={() => setShowDrawer(false)}>
                  &times;
                </button>
              </div>

              <div className="lead-drawer-body">
                <form onSubmit={handleSaveDrawerLead}>
                  {(drawerMode === "add" || drawerMode === "edit") && (<>
                      <div className="lead-form-grid-2">
                        <div className="lead-form-group">
                          <label>Registered Name *</label>
                          <input type="text" className="lead-form-control" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                        </div>
                        <div className="lead-form-group">
                          <label>Mobile No *</label>
                          <input type="text" className="lead-form-control" value={formMobile} onChange={(e) => setFormMobile(e.target.value)} required/>
                        </div>
                      </div>

                      <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                        <div className="lead-form-group">
                          <label>Alternate Mobile</label>
                          <input type="text" className="lead-form-control" value={formAltMobile} onChange={(e) => setFormAltMobile(e.target.value)}/>
                        </div>
                        <div className="lead-form-group">
                          <label>Registered Email</label>
                          <input type="email" className="lead-form-control" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                        </div>
                      </div>

                      <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                        <div className="lead-form-group">
                          <label>State</label>
                          <input type="text" className="lead-form-control" value={formState} onChange={(e) => setFormState(e.target.value)}/>
                        </div>
                        <div className="lead-form-group">
                          <label>City</label>
                          <input type="text" className="lead-form-control" value={formCity} onChange={(e) => setFormCity(e.target.value)}/>
                        </div>
                      </div>

                      <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                        <div className="lead-form-group">
                          <label>Course</label>
                          <Select classNamePrefix="lead-drawer-select" options={drawerCourseOptions} value={drawerCourseOptions.find((opt) => opt.value === formCourse) || (formCourse ? { value: formCourse, label: formCourse } : drawerCourseOptions[0])} onChange={(opt) => setFormCourse(opt ? opt.value : "")} isSearchable isClearable placeholder="Select Course" styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                        </div>
                        <div className="lead-form-group">
                          <label>Centre / Branch</label>
                          <Select classNamePrefix="lead-drawer-select" options={drawerCentreOptions} value={drawerCentreOptions.find((opt) => opt.value === formCentre) || (formCentre ? { value: formCentre, label: formCentre } : drawerCentreOptions[0])} onChange={(opt) => setFormCentre(opt ? opt.value : "")} isSearchable isClearable placeholder="Select Centre" styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                        </div>
                      </div>

                      <div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                        <div className="lead-form-group">
                          <label>Campaign Source</label>
                          <Select classNamePrefix="lead-drawer-select" options={drawerSourceOptions} value={drawerSourceOptions.find((opt) => opt.value === formSource) || (formSource ? { value: formSource, label: formSource } : drawerSourceOptions[0])} onChange={(opt) => setFormSource(opt ? opt.value : "Website")} isSearchable styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                        </div>
                        <div className="lead-form-group">
                          <label>Campaign / Query For</label>
                          <CreatableSelect classNamePrefix="lead-drawer-select" options={drawerCampaignOptions} value={formCampaign
                    ? drawerCampaignOptions.find((opt) => opt.value === formCampaign) || {
                        value: formCampaign,
                        label: formCampaign,
                    }
                    : null} onChange={(opt) => setFormCampaign(opt ? opt.value : "")} isSearchable isClearable placeholder="Select or type campaign..." styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                        </div>
                      </div>
                    </>)}

                  {(drawerMode === "add" || drawerMode === "edit" || drawerMode === "changestate") && (<div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                      <div className="lead-form-group">
                        <label>Lead Stage</label>
                        <Select classNamePrefix="lead-drawer-select" options={drawerStageOptions} value={drawerStageOptions.find((opt) => opt.value === formLeadStage) || (formLeadStage ? { value: formLeadStage, label: formLeadStage } : drawerStageOptions[0])} onChange={(opt) => setFormLeadStage(opt ? opt.value : "Untouched")} isSearchable styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                      </div>
                      <div className="lead-form-group">
                        <label>Lead Sub Stage</label>
                        <Select classNamePrefix="lead-drawer-select" options={drawerSubStageOptions} value={drawerSubStageOptions.find((opt) => opt.value === formLeadSubStage) || (formLeadSubStage ? { value: formLeadSubStage, label: formLeadSubStage } : drawerSubStageOptions[0])} onChange={(opt) => setFormLeadSubStage(opt ? opt.value : "")} isSearchable isClearable placeholder="Select Sub Stage" styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                      </div>
                    </div>)}

                  {(drawerMode === "add" || drawerMode === "edit" || drawerMode === "owner") && (<div className="lead-form-group" style={{ marginTop: "10px" }}>
                      <label>Assigned Counselor / Owner</label>
                      <Select classNamePrefix="lead-drawer-select" options={drawerOwnerOptions} value={drawerOwnerOptions.find((opt) => opt.value === String(formOwner)) || (formOwner ? { value: String(formOwner), label: String(formOwner) } : drawerOwnerOptions[0])} onChange={(opt) => setFormOwner(opt ? opt.value : "")} isSearchable isClearable placeholder="Select Counselor" styles={drawerSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>)}

                  {drawerMode === "changestate" && (<div className="lead-form-grid-2" style={{ marginTop: "10px" }}>
                      <div className="lead-form-group">
                        <label>Follow-up Date 1</label>
                        <CustomDatePicker value={stageFollowup1} onChange={(val) => setStageFollowup1(val)} placeholder="DD-MM-YYYY"/>
                      </div>
                      <div className="lead-form-group">
                        <label>Follow-up Date 2</label>
                        <CustomDatePicker value={stageFollowup2} onChange={(val) => setStageFollowup2(val)} placeholder="DD-MM-YYYY"/>
                      </div>
                    </div>)}

                  <div className="lead-form-group" style={{ marginTop: "10px" }}>
                    <label>Remarks / Notes</label>
                    <textarea className="lead-form-control" value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)} placeholder="Add lead notes or remarks..."/>
                  </div>

                  <button type="submit" className="btn-drawer-primary" style={{ width: "100%", marginTop: "15px" }}>
                    <Save size={14} style={{ display: "inline-block", marginRight: "5px" }}/>
                    {drawerMode === "add"
                ? "Save Lead Details"
                : drawerMode === "edit"
                    ? "Update Lead Details"
                    : drawerMode === "changestate"
                        ? "Save Lead Stage"
                        : "Reassign Lead"}
                  </button>
                </form>

                {/* Activity History Timeline for existing lead edit */}
                {drawerMode !== "add" && editingLead && (<div className="timeline-section">
                    <div className="timeline-title">
                      <Clock size={13} style={{ display: "inline", marginRight: "4px" }}/> Lead Activity Log
                    </div>
                    <div className="timeline-item">
                      <div><b>Created On:</b> {editingLead.createdon || editingLead.rd || 'N/A'}</div>
                      <div className="timeline-time">Source: {editingLead.utm_source || 'Website'}</div>
                    </div>
                    {editingLead.remarks && (<div className="timeline-item">
                        <div><b>Latest Remarks:</b> {editingLead.remarks}</div>
                        <div className="timeline-time">Stage: {editingLead.leadstatus || 'Untouched'}</div>
                      </div>)}
                  </div>)}
              </div>
            </div>
          </div>)}

        {/* Slide Drawer for Import Leads */}
        <LeadImportDrawer
          isOpen={showImportDrawer}
          onClose={() => setShowImportDrawer(false)}
          onSuccess={fetchLeads}
          availableColleges={availableColleges}
          selectedIds={selectedIds}
        />

        {/* College Details Allotment Modal */}
        {editingCollegeLead && (
          <div className="college-modal-overlay" onClick={() => setEditingCollegeLead(null)}>
            <div className="college-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="college-modal-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: "15px" }}>College Details</h3>
                  <div style={{ fontSize: "11px", color: "#ddd", marginTop: "2px" }}>
                    Lead: <b>{editingCollegeLead.name || "Lead"}</b> (ID: {editingCollegeLead.ID})
                  </div>
                </div>
                <button
                  type="button"
                  className="college-modal-close-btn"
                  onClick={() => setEditingCollegeLead(null)}
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!editingCollegeLead) return;
                  setUpdatingCollege(true);
                  const normalizedIds = modalSelectedColleges
                    .map((sel) => {
                      const selTrim = String(sel).trim();
                      const found = availableColleges.find(
                        (c) => String(c.id) === selTrim || c.name.toLowerCase() === selTrim.toLowerCase()
                      );
                      return found ? String(found.id) : selTrim;
                    })
                    .filter(Boolean);
                  const collegeValue = Array.from(new Set(normalizedIds)).join(",");
                  try {
                    await crmAPI.allotManagerLead(editingCollegeLead.ID, collegeValue);
                    setEditingCollegeLead(null);
                    showSuccess("Updated", "College allotment updated successfully.");
                    fetchLeads();
                  } catch (err) {
                    showError(err.response?.data?.message || "Failed to update college.");
                  } finally {
                    setUpdatingCollege(false);
                  }
                }}
              >
                <div style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", background: "#f8fafc" }}>
                  <input
                    type="text"
                    placeholder="Search college..."
                    value={collegeSearch}
                    onChange={(e) => setCollegeSearch(e.target.value)}
                    style={{
                      flex: 1,
                      height: "30px",
                      padding: "4px 10px",
                      borderRadius: "4px",
                      border: "1px solid #cbd5e1",
                      fontSize: "12.5px",
                    }}
                  />
                  <span style={{ fontSize: "12px", fontWeight: 600, color: "#0b3d79", whiteSpace: "nowrap" }}>
                    Selected: {modalSelectedColleges.length}
                  </span>
                </div>

                <div className="college-modal-table-wrap">
                  <table className="college-modal-table">
                    <thead>
                      <tr>
                        <th className="center" style={{ width: "45px" }}>SN</th>
                        <th className="center" style={{ width: "45px" }}>#</th>
                        <th>College Name</th>
                        <th style={{ width: "85px", textAlign: "center" }}>College ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableColleges
                        .filter((c) => !collegeSearch.trim() || c.name.toLowerCase().includes(collegeSearch.toLowerCase()) || String(c.id).includes(collegeSearch.trim()))
                        .map((col, index) => {
                          const colIdStr = String(col.id).trim();
                          const isChecked = modalSelectedColleges.some(
                            (sel) =>
                              String(sel).trim() === colIdStr ||
                              String(sel).trim().toLowerCase() === col.name.toLowerCase()
                          );
                          const toggleCol = () => {
                            const nameStr = col.name.toLowerCase();
                            setModalSelectedColleges((prev) => {
                              const exists = prev.some(
                                (p) => String(p).trim() === colIdStr || String(p).trim().toLowerCase() === nameStr
                              );
                              if (exists) {
                                return prev.filter(
                                  (p) => String(p).trim() !== colIdStr && String(p).trim().toLowerCase() !== nameStr
                                );
                              }
                              return [...prev, colIdStr];
                            });
                          };
                          return (
                            <tr
                              key={colIdStr}
                              onClick={toggleCol}
                              style={{ cursor: "pointer", background: isChecked ? "#f0f8ff" : undefined }}
                            >
                              <td className="col-sn center">{index + 1}</td>
                              <td className="col-check center" onClick={(e) => e.stopPropagation()}>
                                <input type="checkbox" checked={isChecked} onChange={toggleCol} />
                              </td>
                              <td
                                className="col-name"
                                style={{ fontWeight: isChecked ? 600 : 400, color: isChecked ? "#0066cc" : "inherit" }}
                              >
                                {col.name}
                              </td>
                              <td style={{ textAlign: "center", fontWeight: 600, color: "#555" }}>
                                {col.id}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                <div className="college-modal-footer">
                  <button type="submit" className="btn-update-college-submit" disabled={updatingCollege}>
                    {updatingCollege ? "Updating..." : "Update College"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
export default LeadManagerPage;
