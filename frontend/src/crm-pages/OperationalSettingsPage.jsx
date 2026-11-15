import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { List, Search, PlusSquare, Edit, Trash2, X, ChevronDown, ChevronUp, Check, Menu, MoreVertical } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import { WebsiteSettingsView } from "./WebsiteSettingsPage";
import LeadSourceView from "./LeadSourceView";
import LeadStatusView from "./LeadStatusView";
import LeadSubStageView from "./LeadSubStageView";
import CentreDetailsView from "./CentreDetailsView";
import CoursesView from "./CoursesView";
import BatchDetailsView from "./BatchDetailsView";
import UserLogFilePage from "./UserLogFilePage";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import "./PageStructure.css";
const OperationalSettingsPage = ({ defaultTab }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = defaultTab || searchParams.get("tab") || "courses";
    const [activeTab, setActiveTab] = useState(tabParam);
    const [branches, setBranches] = useState([]);
    const [courses, setCourses] = useState([]);
    const [batches, setBatches] = useState([]);
    const [sources, setSources] = useState([]);
    const [statuses, setStatuses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedIds, setSelectedIds] = useState([]);
    // Modal states
    const [showModal, setShowModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [formName, setFormName] = useState("");
    const [formField2, setFormField2] = useState("");
    const [formField3, setFormField3] = useState("");
    const [formField4, setFormField4] = useState("");
    const [formSortOrder, setFormSortOrder] = useState("0");
    const [formStatus, setFormStatus] = useState(1);

    // Dynamic Priority+ Navigation state
    const [visibleCount, setVisibleCount] = useState(7);
    const [moreOpen, setMoreOpen] = useState(false);
    const [dropdownAlign, setDropdownAlign] = useState("right");
    const navContainerRef = useRef(null);
    const measureContainerRef = useRef(null);
    const moreMenuRef = useRef(null);

    const navTabsList = useMemo(() => [
        { id: "courses", label: "Courses" },
        { id: "batches", label: "Batch Details" },
        { id: "branches", label: "Centre Details" },
        { id: "lead-source", label: "Lead Source" },
        { id: "lead-status", label: "Lead Status" },
        { id: "lead-sub-stage", label: "Lead Sub Stage" },
        { id: "settings", label: "Website Settings" },
    ], []);

    const isTabActive = (tabId) => {
        if (tabId === "courses") return activeTab === "courses";
        if (tabId === "batches") return activeTab === "batches" || activeTab === "batch-details";
        if (tabId === "branches") return activeTab === "branches" || activeTab === "centre-details";
        if (tabId === "lead-source") return activeTab === "lead-source" || activeTab === "sources";
        if (tabId === "lead-status") return activeTab === "lead-status" || activeTab === "statuses";
        if (tabId === "lead-sub-stage") return activeTab === "lead-sub-stage";
        if (tabId === "settings") return activeTab === "settings" || activeTab === "website-settings";
        return false;
    };

    const visibleTabs = useMemo(() => navTabsList.slice(0, visibleCount), [navTabsList, visibleCount]);
    const overflowTabs = useMemo(() => navTabsList.slice(visibleCount), [navTabsList, visibleCount]);
    const isOverflowActive = useMemo(() => overflowTabs.some((tab) => isTabActive(tab.id)), [overflowTabs, activeTab]);

    // Realistic fallback widths matching font-size: 15px, font-weight: 500/700, padding: 10px 14px, gap: 6px, icon: 13px, margin: 2px
    const FALLBACK_TAB_WIDTHS = useMemo(() => [
        110, // Courses
        148, // Batch Details
        152, // Centre Details
        135, // Lead Source
        135, // Lead Status
        160, // Lead Sub Stage
        175, // Website Settings
    ], []);
    const FALLBACK_MORE_WIDTH = 52;

    const handleToggleMore = () => {
        setMoreOpen((prev) => {
            const nextState = !prev;
            if (nextState && moreMenuRef.current) {
                const rect = moreMenuRef.current.getBoundingClientRect();
                // If button is very close to the left edge of the screen (< 215px), open towards right
                if (rect.right < 215) {
                    setDropdownAlign("left");
                } else {
                    // Otherwise open towards left (align-right) so it stays neatly inside the card
                    setDropdownAlign("right");
                }
            }
            return nextState;
        });
    };

    // Dynamically calculate how many tabs fit in available container width
    const updateVisibleTabs = () => {
        if (!navContainerRef.current) return;

        const containerWidth = navContainerRef.current.clientWidth;
        if (!containerWidth) return;

        let widths = [];
        let moreWidth = FALLBACK_MORE_WIDTH;

        if (measureContainerRef.current) {
            const tabEls = measureContainerRef.current.querySelectorAll("li[data-tab-id]");
            const moreEl = measureContainerRef.current.querySelector("li[data-more]");

            if (tabEls && tabEls.length === navTabsList.length) {
                widths = Array.from(tabEls).map((el, idx) => {
                    const rect = el.getBoundingClientRect();
                    const style = window.getComputedStyle(el);
                    const mr = parseFloat(style.marginRight) || 2;
                    const measured = Math.ceil(rect.width + mr);
                    // Protect against unrendered / unstyled zero widths
                    return measured > 50 ? measured : FALLBACK_TAB_WIDTHS[idx];
                });
            }

            if (moreEl) {
                const rect = moreEl.getBoundingClientRect();
                const style = window.getComputedStyle(moreEl);
                const mr = parseFloat(style.marginRight) || 2;
                const measuredMore = Math.ceil(rect.width + mr);
                moreWidth = measuredMore > 30 ? measuredMore : FALLBACK_MORE_WIDTH;
            }
        }

        if (widths.length !== navTabsList.length) {
            widths = FALLBACK_TAB_WIDTHS;
        }

        // Available horizontal space inside .nav-tabs (accounting for ul padding 0 5px + safety buffer)
        const maxSpace = containerWidth - 14;
        const totalAllTabsWidth = widths.reduce((sum, w) => sum + w, 0);

        // If all 7 tabs fit comfortably within the available space
        if (totalAllTabsWidth <= maxSpace) {
            setVisibleCount(widths.length);
            return;
        }

        // Available space for visible tabs alongside the three-dot button
        const availableSpaceForTabs = maxSpace - moreWidth - 4;
        let accumulated = 0;
        let count = 0;

        for (let i = 0; i < widths.length; i++) {
            if (accumulated + widths[i] <= availableSpaceForTabs) {
                accumulated += widths[i];
                count++;
            } else {
                break;
            }
        }

        // Keep at least 1 tab visible outside
        setVisibleCount(Math.max(1, count));
    };

    useEffect(() => {
        updateVisibleTabs();

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(updateVisibleTabs);
        }

        let resizeObserver;
        if (typeof ResizeObserver !== "undefined" && navContainerRef.current) {
            resizeObserver = new ResizeObserver(() => {
                updateVisibleTabs();
            });
            resizeObserver.observe(navContainerRef.current);
        }

        const handleResize = () => {
            updateVisibleTabs();
            setMoreOpen(false);
        };

        window.addEventListener("resize", handleResize);

        return () => {
            if (resizeObserver) {
                resizeObserver.disconnect();
            }
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    // Outside click & Escape to close three-dot menu dropdown
    useEffect(() => {
        if (!moreOpen) return;
        const handleOutsideClick = (e) => {
            if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
                setMoreOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setMoreOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [moreOpen]);

    useEffect(() => {
        if (defaultTab) {
            setActiveTab(defaultTab);
        }
        else if (tabParam) {
            setActiveTab(tabParam);
        }
    }, [defaultTab, tabParam]);
    const switchTab = (tab) => {
        setActiveTab(tab);
        setSearchParams({ tab });
        setSearch("");
        setStatusFilter("all");
        setSelectedIds([]);
        setMobileMenuOpen(false);
    };
    const fetchSettings = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data.success) {
                setBranches(res.data.branches || []);
                setCourses(res.data.courses || []);
                setBatches(res.data.batches || []);
                setSources(res.data.sources || []);
                setStatuses(res.data.statuses || []);
            }
        }
        catch (e) {
            console.error("Failed to load operational settings:", e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchSettings();
    }, []);
    // Compute current data list
    const currentList = useMemo(() => {
        switch (activeTab) {
            case "courses":
                return courses.map((c) => ({
                    id: c.ID,
                    name: c.coursename,
                    code: `Fee: ₹${Number(c.fees || 0).toLocaleString()}`,
                    details: `Sort #${c.sortorder || c.ID}`,
                    status: c.status,
                    sort: c.sortorder || c.ID,
                    raw: c,
                }));
            case "batches":
                return batches.map((b) => ({
                    id: b.ID,
                    name: b.batchname,
                    code: b.course || "General Course",
                    details: b.faculty ? `Faculty: ${b.faculty}` : `Fee: ₹${b.fees || 0}`,
                    status: b.status,
                    sort: b.ID,
                    raw: b,
                }));
            case "branches":
                return branches.map((b) => ({
                    id: b.ID,
                    name: b.branchname,
                    code: b.address || "Centre Address",
                    details: "Active Centre",
                    status: b.status,
                    sort: b.ID,
                    raw: b,
                }));
            case "lead-source":
            case "sources":
                return sources.map((s) => ({
                    id: s.ID,
                    name: s.source,
                    code: `Order: ${s.sortorder || s.ID}`,
                    details: "Inbound Channel",
                    status: s.status,
                    sort: s.sortorder || s.ID,
                    raw: s,
                }));
            case "lead-status":
            case "statuses":
            case "lead-sub-stage":
                return statuses.map((st) => ({
                    id: st.ID,
                    name: st.leadstatus,
                    code: st.substage ? `Sub-Stage: ${st.substage}` : `Order: ${st.sortorder || st.ID}`,
                    details: "Pipeline Stage",
                    status: st.status,
                    sort: st.sortorder || st.ID,
                    raw: st,
                }));
            default:
                return courses.map((c) => ({
                    id: c.ID,
                    name: c.coursename,
                    code: `Fee: ₹${c.fees || 0}`,
                    details: `Sort #${c.sortorder || c.ID}`,
                    status: c.status,
                    sort: c.sortorder || c.ID,
                    raw: c,
                }));
        }
    }, [activeTab, courses, batches, branches, sources, statuses]);
    // Filtered by search & status
    const filteredList = useMemo(() => {
        return currentList.filter((item) => {
            const matchSearch = debouncedSearch === "" ||
                item.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                item.code.toLowerCase().includes(debouncedSearch.toLowerCase());
            const matchStatus = statusFilter === "all" || item.status === statusFilter;
            return matchSearch && matchStatus;
        });
    }, [currentList, debouncedSearch, statusFilter]);
    const activeCount = useMemo(() => currentList.filter((x) => x.status === 1).length, [currentList]);
    const inactiveCount = useMemo(() => currentList.filter((x) => x.status === 0).length, [currentList]);
    const getTabTitle = () => {
        switch (activeTab) {
            case "courses":
                return "Course Details";
            case "batches":
                return "Batch Details";
            case "branches":
                return "Centre Details";
            case "lead-source":
            case "sources":
                return "Lead Source";
            case "lead-status":
            case "statuses":
                return "Lead Stage";
            case "lead-sub-stage":
                return "Lead Sub Stage";
            case "settings":
            case "website-settings":
            case "website-setting":
            case "websitesettings":
                return "Website Settings";
            default:
                return "Operational Settings";
        }
    };
    const openAddModal = () => {
        setEditingItem(null);
        setFormName("");
        setFormField2("");
        setFormField3("");
        setFormField4("");
        setFormSortOrder("0");
        setFormStatus(1);
        setShowModal(true);
    };
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormName(item.name || "");
        setFormStatus(item.status !== undefined ? item.status : 1);
        setFormSortOrder(String(item.sort || 0));
        const raw = item.raw || {};
        if (activeTab === "courses") {
            setFormField2(raw.fees || "0");
            setFormField3(raw.tagline || raw.subtitle || "");
            setFormField4(raw.description || raw.discription || "");
        }
        else if (activeTab === "batches") {
            setFormField2(raw.course || "");
            setFormField3(raw.fees || "0");
            setFormField4(raw.faculty || "");
        }
        else if (activeTab === "branches") {
            setFormField2(raw.address || "");
        }
        else if (activeTab.includes("status")) {
            setFormField2(raw.substage || "");
        }
        setShowModal(true);
    };
    const handleSaveItem = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            alert("Name is required");
            return;
        }
        try {
            if (activeTab === "courses") {
                if (editingItem) {
                    await crmAPI.updateCourse(editingItem.id, {
                        coursename: formName,
                        fees: formFormFieldClean(formField2),
                        tagline: formField3 ? formField3.trim() : "",
                        description: formField4 ? formField4.trim() : "",
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
                else {
                    await crmAPI.createCourse({
                        coursename: formName,
                        fees: formFormFieldClean(formField2),
                        tagline: formField3 ? formField3.trim() : "",
                        description: formField4 ? formField4.trim() : "",
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
            }
            else if (activeTab === "batches") {
                if (editingItem) {
                    await crmAPI.updateBatch(editingItem.id, {
                        batchname: formName,
                        course: formField2 || "General Course",
                        fees: formFormFieldClean(formField3),
                        faculty: formField4,
                        status: formStatus,
                    });
                }
                else {
                    await crmAPI.createBatch({
                        batchname: formName,
                        course: formField2 || "General Course",
                        fees: formFormFieldClean(formField3),
                        faculty: formField4,
                        status: formStatus,
                    });
                }
            }
            else if (activeTab === "branches") {
                if (editingItem) {
                    await crmAPI.updateBranch(editingItem.id, {
                        branchname: formName,
                        address: formField2,
                        status: formStatus,
                    });
                }
                else {
                    await crmAPI.createBranch({
                        branchname: formName,
                        address: formField2,
                        status: formStatus,
                    });
                }
            }
            else if (activeTab === "lead-source" || activeTab === "sources") {
                if (editingItem) {
                    await crmAPI.updateLeadSource(editingItem.id, {
                        source: formName,
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
                else {
                    await crmAPI.createLeadSource({
                        source: formName,
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
            }
            else if (activeTab.includes("status")) {
                if (editingItem) {
                    await crmAPI.updateLeadStatus(editingItem.id, {
                        leadstatus: formName,
                        substage: formField2,
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
                else {
                    await crmAPI.createLeadStatus({
                        leadstatus: formName,
                        substage: formField2,
                        sortorder: Number(formSortOrder),
                        status: formStatus,
                    });
                }
            }
            setShowModal(false);
            fetchSettings();
            alert("Saved successfully to MySQL database!");
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save record.");
        }
    };
    const formFormFieldClean = (v) => {
        return v ? v.replace(/[^\d.]/g, "") : "0";
    };
    const handleDeleteItem = async (id) => {
        const confirmed = await showConfirm("Are you sure you want to delete this setting record?", {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            if (activeTab === "courses") {
                await crmAPI.deleteCourse(id);
            }
            else if (activeTab === "batches") {
                await crmAPI.deleteBatch(id);
            }
            else if (activeTab === "branches") {
                await crmAPI.deleteBranch(id);
            }
            else if (activeTab === "lead-source" || activeTab === "sources") {
                await crmAPI.deleteLeadSource(id);
            }
            else if (activeTab.includes("status")) {
                await crmAPI.deleteLeadStatus(id);
            }
            fetchSettings();
            showSuccess("Record deleted successfully!");
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to delete record.");
        }
    };
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredList.map((x) => x.id));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelectOne = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    };
    const handleBulkStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} item(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map(async (id) => {
                if (activeTab === "courses") {
                    await crmAPI.updateCourse(id, { status: newStatus });
                }
                else if (activeTab === "batches") {
                    await crmAPI.updateBatch(id, { status: newStatus });
                }
                else if (activeTab === "branches") {
                    await crmAPI.updateBranch(id, { status: newStatus });
                }
                else if (activeTab === "lead-source" || activeTab === "sources") {
                    await crmAPI.updateLeadSource(id, { status: newStatus });
                }
                else if (activeTab.includes("status")) {
                    await crmAPI.updateLeadStatus(id, { status: newStatus });
                }
            }));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} item(s).`);
            setSelectedIds([]);
            fetchSettings();
        }
        catch (err) {
            showError("Failed to update status for selected items.");
        }
    };
    const handleBulkDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected item(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (confirmed) {
            try {
                await Promise.all(selectedIds.map(async (id) => {
                    if (activeTab === "courses") {
                        await crmAPI.deleteCourse(id);
                    }
                    else if (activeTab === "batches") {
                        await crmAPI.deleteBatch(id);
                    }
                    else if (activeTab === "branches") {
                        await crmAPI.deleteBranch(id);
                    }
                    else if (activeTab === "lead-source" || activeTab === "sources") {
                        await crmAPI.deleteLeadSource(id);
                    }
                    else if (activeTab.includes("status")) {
                        await crmAPI.deleteLeadStatus(id);
                    }
                }));
                showSuccess(`Deleted ${selectedIds.length} item(s) successfully.`);
                setSelectedIds([]);
                fetchSettings();
            }
            catch (err) {
                showError("Failed to delete selected items.");
            }
        }
    };
    return (<AdminLayout pageName={getTabTitle()}>
      <div className="content-wrapper">

        {/* Custom Nav Tabs Card with Priority+ Dynamic Responsive Overflow */}
        <div className="nav-tabs-custom" ref={navContainerRef}>
          <ul className="nav nav-tabs">
            {visibleTabs.map((tab) => {
              const active = isTabActive(tab.id);
              return (
                <li key={tab.id} className={active ? "active" : ""}>
                  <a
                    href={`#${tab.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      switchTab(tab.id);
                    }}
                  >
                    <List
                      size={13}
                      className={active ? "tab-icon-green" : "tab-icon-red"}
                    />{" "}
                    {tab.label}
                  </a>
                </li>
              );
            })}

            {/* Three-dot (⋮) menu icon tab when remaining items don't fit */}
            {overflowTabs.length > 0 && (
              <li
                className={`nav-tab-more ${isOverflowActive ? "active" : ""} ${moreOpen ? "open" : ""}`}
                ref={moreMenuRef}
              >
                <button
                  type="button"
                  className="nav-tab-more-btn"
                  onClick={handleToggleMore}
                  aria-expanded={moreOpen}
                  aria-label="More navigation tabs"
                  title="More sections"
                >
                  <MoreVertical
                    size={16}
                    className={isOverflowActive ? "tab-icon-green" : ""}
                  />
                  {isOverflowActive && <span className="nav-tab-more-dot" />}
                </button>

                {moreOpen && (
                  <div className={`nav-more-dropdown align-${dropdownAlign}`}>
                    <div className="nav-more-dropdown-header">
                      <span>More Sections</span>
                      <span className="nav-more-count">{overflowTabs.length}</span>
                    </div>
                    <div className="nav-more-dropdown-list">
                      {overflowTabs.map((tab) => {
                        const active = isTabActive(tab.id);
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            className={`nav-more-dropdown-item ${active ? "active" : ""}`}
                            onClick={() => {
                              switchTab(tab.id);
                              setMoreOpen(false);
                            }}
                          >
                            <div className="nav-more-item-left">
                              <List
                                size={13}
                                className={active ? "tab-icon-green" : "tab-icon-red"}
                              />
                              <span className="nav-more-item-label">{tab.label}</span>
                            </div>
                            {active && (
                              <span className="nav-more-active-badge">
                                <Check size={12} /> Active
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </li>
            )}
          </ul>

          {/* Hidden offscreen container for precise dynamic width measurement */}
          <div
            ref={measureContainerRef}
            aria-hidden="true"
            className="nav-tabs-custom nav-measure-container"
          >
            <ul className="nav nav-tabs" style={{ display: "flex", flexWrap: "nowrap" }}>
              {navTabsList.map((tab) => (
                <li key={`measure-${tab.id}`} data-tab-id={tab.id}>
                  <a href="#measure" onClick={(e) => e.preventDefault()}>
                    <List size={13} className="tab-icon-green" /> {tab.label}
                  </a>
                </li>
              ))}
              <li className="nav-tab-more" data-more="true">
                <button type="button" className="nav-tab-more-btn">
                  <MoreVertical size={16} />
                </button>
              </li>
            </ul>
          </div>

          <div className="tab-content">
            {activeTab === "courses" ? (<CoursesView onRefresh={fetchSettings}/>) : activeTab === "batches" || activeTab === "batch-details" ? (<BatchDetailsView onRefresh={fetchSettings}/>) : activeTab === "settings" || activeTab === "website-settings" ? (<WebsiteSettingsView />) : activeTab === "branches" || activeTab === "centre-details" ? (<CentreDetailsView onRefresh={fetchSettings}/>) : activeTab === "lead-source" || activeTab === "sources" ? (<LeadSourceView onRefresh={fetchSettings}/>) : activeTab === "lead-status" || activeTab === "statuses" ? (<LeadStatusView onRefresh={fetchSettings}/>) : activeTab === "lead-sub-stage" ? (<LeadSubStageView onRefresh={fetchSettings}/>) : activeTab === "logfiles" || activeTab === "user-log-file" || activeTab === "log-files" || activeTab === "user_log_file" ? (<UserLogFilePage isEmbedded={true} embedded={true} />) : (<>
                {/* Toolbar Form */}
                <div className="box-header-toolbar">
              <table width="100%" border={0} cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td>
                      <button type="button" className="btn-add-page" onClick={openAddModal}>
                        <PlusSquare size={13}/>
                        <span>ADD NEW {getTabTitle().toUpperCase()}</span>
                      </button>
                    </td>
                    <td align="right" style={{ fontSize: "12px" }}>
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <input type="text" className="toolbar-search-input" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)}/>
                        <Search size={13} style={{
                position: "absolute",
                right: "8px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#888",
                pointerEvents: "none",
            }}/>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Small Boxes Row */}
            <div className="small-boxes-row">
              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === 1 ? "all" : 1)}>
                <div className={`small-box bg-green-gradient ${statusFilter === 1 ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Active : <b>{activeCount}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === 0 ? "all" : 0)}>
                <div className={`small-box bg-yellow-gradient ${statusFilter === 0 ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Inactive : <b>{inactiveCount}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col">
                <div className="small-box bg-red-gradient">
                  <div className="inner">
                    Total In MySQL : <b>{currentList.length}</b>
                  </div>
                </div>
              </div>
            </div>

            {/* Bulk Action Options Bar / All Records Header */}
            <div className="records-bulk-bar" style={{ padding: "0 10px", marginTop: "15px" }}>
              <div className="all-records-title">All Records : {filteredList.length}</div>
              {selectedIds.length > 0 && (<div className="bulk-options-group">
                  <button type="button" className="btn-bulk-delete" onClick={handleBulkDelete}>
                    Delete
                  </button>
                  <button type="button" className="btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                    <span className="dot-green"></span> Active
                  </button>
                  <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                    <span className="dot-red"></span> Inactive
                  </button>
                </div>)}
            </div>

            {/* The Exact Table */}
            <div style={{ width: "100%", overflowX: "auto" }}>
              <table className="exact-php-table" id="tblData" cellPadding={1} cellSpacing={1}>
                <thead>
                  <tr className="header-row">
                    <td style={{ width: "50px" }}>ID</td>
                    <td style={{ width: "50px" }}>
                      <input type="checkbox" checked={filteredList.length > 0 &&
                selectedIds.length === filteredList.length} onChange={toggleSelectAll} style={{ cursor: "pointer" }}/>
                    </td>
                    <td style={{ width: "80px" }}>Sort</td>
                    <td style={{ width: "100px", textAlign: "left", paddingLeft: "10px" }}>
                      Status
                    </td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Name / Title</td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Info / Code</td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Details</td>
                    <td style={{ width: "65px" }}>Action</td>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (<tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#666" }}>
                        Loading data from MySQL...
                      </td>
                    </tr>) : filteredList.length === 0 ? (<tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#0000FF", fontSize: "14px", fontWeight: "bold" }}>
                        No records found in MySQL database.
                      </td>
                    </tr>) : (filteredList.map((item, index) => {
                const rowClass = index % 2 === 0 ? "row-white" : "row-ghost";
                return (<tr key={item.id} className={rowClass} style={{ height: "30px", textAlign: "center" }}>
                          <td>
                            <b>{item.id}</b>
                          </td>
                          <td>
                            <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleSelectOne(item.id)} style={{ cursor: "pointer" }}/>
                          </td>
                          <td>
                            <input type="text" className="exact-sort-input" defaultValue={item.sort} readOnly/>
                          </td>
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            <span className="status-pill">
                              {item.status === 1 ? (<>
                                  <span className="dot-green"/>
                                  <span className="txt-green">Active</span>
                                </>) : (<>
                                  <span className="dot-red"/>
                                  <span className="txt-red">Inactive</span>
                                </>)}
                            </span>
                          </td>
                          <td style={{ textAlign: "left", paddingLeft: "10px", fontWeight: "bold" }}>
                            {item.name}
                          </td>
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            {item.code || "-"}
                          </td>
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            {item.details || "-"}
                          </td>
                          <td>
                            <div style={{ display: "flex", justifyContent: "center", gap: "6px" }}>
                              <span style={{ color: "#3c8dbc", cursor: "pointer" }} title="Edit" onClick={() => openEditModal(item)}>
                                <Edit size={13}/>
                              </span>
                              <span style={{ color: "#dd4b39", cursor: "pointer" }} title="Delete" onClick={() => handleDeleteItem(item.id)}>
                                <Trash2 size={13}/>
                              </span>
                            </div>
                          </td>
                        </tr>);
            }))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <table className="exact-footer-table">
              <tbody>
                <tr style={{ height: "30px" }}>
                  <td className="nextpage"></td>
                  <td className="record-count-text">
                    Total Records = {filteredList.length}
                  </td>
                </tr>
              </tbody>
            </table>
              </>)}
          </div>
        </div>

        {/* Modal for Add / Edit Setting Item */}
        {showModal && (<div className="exact-modal-backdrop" onClick={() => setShowModal(false)}>
            <div className="exact-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="exact-modal-header">
                <span>{editingItem ? `Edit ${getTabTitle()}` : `Add New ${getTabTitle()}`}</span>
                <span className="close-btn" onClick={() => setShowModal(false)}>
                  <X size={16}/>
                </span>
              </div>
              <form onSubmit={handleSaveItem}>
                <div className="exact-modal-body">
                  <div className="exact-form-group">
                    <label>
                      {activeTab === "courses"
                ? "Course Name *"
                : activeTab === "batches"
                    ? "Batch Name *"
                    : activeTab === "branches"
                        ? "Centre / Branch Name *"
                        : activeTab.includes("source")
                            ? "Lead Source Name *"
                            : "Lead Status Name *"}
                    </label>
                    <input type="text" className="exact-form-control" value={formName} onChange={(e) => setFormName(e.target.value)} required placeholder="e.g. Title or Name"/>
                  </div>

                  {activeTab === "courses" && (<>
                      <div className="exact-form-group">
                        <label>Course Fee (₹)</label>
                        <input type="number" className="exact-form-control" value={formField2} onChange={(e) => setFormField2(e.target.value)} placeholder="e.g. 45000"/>
                      </div>
                      <div className="exact-form-group">
                        <label>Course Tagline / Subtitle</label>
                        <input type="text" className="exact-form-control" value={formField3} onChange={(e) => setFormField3(e.target.value)} placeholder="e.g. Master Design Entrance Examination"/>
                      </div>
                      <div className="exact-form-group">
                        <label>Course Description / Syllabus</label>
                        <textarea className="exact-form-control" rows={3} value={formField4} onChange={(e) => setFormField4(e.target.value)} placeholder="Enter full course overview, syllabus, or details..."/>
                      </div>
                    </>)}

                  {activeTab === "batches" && (<>
                      <div className="exact-form-group">
                        <label>Target Course</label>
                        <input type="text" className="exact-form-control" value={formField2} onChange={(e) => setFormField2(e.target.value)} placeholder="e.g. NIFT Regular 2025"/>
                      </div>
                      <div className="exact-form-group">
                        <label>Batch Fee (₹)</label>
                        <input type="number" className="exact-form-control" value={formField3} onChange={(e) => setFormField3(e.target.value)}/>
                      </div>
                      <div className="exact-form-group">
                        <label>Assigned Faculty / Mentor</label>
                        <input type="text" className="exact-form-control" value={formField4} onChange={(e) => setFormField4(e.target.value)} placeholder="Faculty Name"/>
                      </div>
                    </>)}

                  {activeTab === "branches" && (<div className="exact-form-group">
                      <label>Centre Address / Location</label>
                      <textarea className="exact-form-control" rows={3} value={formField2} onChange={(e) => setFormField2(e.target.value)} placeholder="Complete centre address"/>
                    </div>)}

                  {activeTab.includes("status") && (<div className="exact-form-group">
                      <label>Sub Stage / Remarks</label>
                      <input type="text" className="exact-form-control" value={formField2} onChange={(e) => setFormField2(e.target.value)} placeholder="e.g. Demo Attended / Followup"/>
                    </div>)}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div className="exact-form-group">
                      <label>Sort Order</label>
                      <input type="number" className="exact-form-control" value={formSortOrder} onChange={(e) => setFormSortOrder(e.target.value)}/>
                    </div>
                    <div className="exact-form-group">
                      <label>Status</label>
                      <Select value={{
                value: String(formStatus),
                label: formStatus === 1 ? "Active" : "Inactive",
            }} onChange={(opt) => {
                if (opt)
                    setFormStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Active" },
                { value: "0", label: "Inactive" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                    </div>
                  </div>
                </div>

                <div className="exact-modal-footer">
                  <button type="button" className="modal-btn-cancel" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="modal-btn-save">
                    {editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default OperationalSettingsPage;
