import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  SlidersHorizontal,
  LayoutDashboard,
  Settings,
  RotateCcw,
  Save,
  AlertCircle,
  Sparkles,
  GripVertical,
  ChevronsUp,
  ChevronUp,
  ChevronDown,
  ChevronsDown,
  ChevronRight,
  Check,
  EyeOff,
  List,
  Search,
  PlusSquare,
  X,
  Edit2,
  Trash2,
  Layers,
  FolderOpen,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import {
  showConfirm,
  showSuccess,
  showError,
  showWarning,
  showToast,
} from "../utils/sweetalert";
import {
  DEFAULT_SIDEBAR_ORDER,
  DEFAULT_SETTINGS_ORDER,
  DEFAULT_LMS_HIERARCHY,
  SETTINGS_ITEMS_META,
  flattenHierarchy,
  serializeHierarchy,
  hydrateHierarchy,
} from "../lib/consoleSettings";
import useDebounce from "../hooks/useDebounce";
import "./PageStructure.css";

// Clean sort formatter for database table
const formatSort = (sortVal) => {
  if (sortVal === undefined || sortVal === null) return "1.00";
  return String(sortVal);
};

export default function PageStructurePage() {
  // Hierarchical Navigation Structure State (restored immediately from localStorage if available)
  const [hierarchy, setHierarchy] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0) {
          return hydrateHierarchy(parsed.hierarchy);
        }
      }
      const savedH = localStorage.getItem("console_nav_hierarchy");
      if (savedH) {
        const parsedH = JSON.parse(savedH);
        if (Array.isArray(parsedH) && parsedH.length > 0) {
          return hydrateHierarchy(parsedH);
        }
      }
    } catch {}
    return DEFAULT_LMS_HIERARCHY;
  });

  const [settingsOrder, setSettingsOrder] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.settingsOrder)) {
          return parsed.settingsOrder;
        }
      }
    } catch {}
    return DEFAULT_SETTINGS_ORDER;
  });

  const [inactiveItems, setInactiveItems] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.inactiveItems)) {
          return parsed.inactiveItems;
        }
      }
    } catch {}
    return [];
  });

  const [initialState, setInitialState] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        const h = Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0
          ? hydrateHierarchy(parsed.hierarchy)
          : DEFAULT_LMS_HIERARCHY;
        return {
          hierarchy: h,
          settingsOrder: Array.isArray(parsed.settingsOrder) ? parsed.settingsOrder : DEFAULT_SETTINGS_ORDER,
          inactiveItems: Array.isArray(parsed.inactiveItems) ? parsed.inactiveItems : [],
        };
      }
    } catch {}
    return {
      hierarchy: DEFAULT_LMS_HIERARCHY,
      settingsOrder: DEFAULT_SETTINGS_ORDER,
      inactiveItems: [],
    };
  });

  // Track expanded main menus (all open by default for clear hierarchical visibility)
  const [expandedMenus, setExpandedMenus] = useState(() => {
    const exp = {};
    DEFAULT_LMS_HIERARCHY.forEach((sec) => {
      (sec.mainMenus || []).forEach((m) => {
        exp[m.id] = true;
      });
    });
    return exp;
  });

  const [loadingNav, setLoadingNav] = useState(true);
  const [savingNav, setSavingNav] = useState(false);
  const [dragItem, setDragItem] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [activeTab, setActiveTab] = useState("all"); // "all", "sidebar", "settings", "datatable"

  // Raw Database Table State
  const [dbPages, setDbPages] = useState([]);
  const [loadingDb, setLoadingDb] = useState(false);
  const [stats, setStats] = useState({
    active: 0,
    inactive: 0,
    archive: 0,
    total: 0,
  });
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);

  // Edit / Add Modal States for Raw Datatable
  const [editItem, setEditItem] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formCategory, setFormCategory] = useState(1);
  const [formSort, setFormSort] = useState("1.00");
  const [formStatus, setFormStatus] = useState(1);
  const [formAllotStatus, setFormAllotStatus] = useState(1);
  const [formIcon, setFormIcon] = useState("fa fa-circle-o");
  const [formColor, setFormColor] = useState("#4f46e5");

  // Flat sidebar order computed from the current hierarchy
  const currentSidebarOrder = useMemo(() => {
    return flattenHierarchy(hierarchy);
  }, [hierarchy]);

  // Determine if there are unsaved order changes
  const hasUnsavedChanges = useMemo(() => {
    return (
      JSON.stringify(currentSidebarOrder) !==
        JSON.stringify(flattenHierarchy(initialState.hierarchy)) ||
      JSON.stringify(settingsOrder) !==
        JSON.stringify(initialState.settingsOrder) ||
      JSON.stringify([...inactiveItems].sort()) !==
        JSON.stringify([...initialState.inactiveItems].sort())
    );
  }, [currentSidebarOrder, settingsOrder, inactiveItems, initialState]);

  // Count total pages across sections
  const totalSidebarPagesCount = useMemo(() => {
    let count = 0;
    hierarchy.forEach((sec) => {
      (sec.mainMenus || []).forEach((main) => {
        if (main.submenus && main.submenus.length > 0) {
          count += main.submenus.length;
        } else {
          count += 1;
        }
      });
    });
    return count;
  }, [hierarchy]);

  // Fetch Console Navigation Order from Backend
  const fetchConsoleNavOrder = useCallback(async () => {
    setLoadingNav(true);
    try {
      const res = await lmsAPI.getConsoleNavigationOrder();
      if (res.data?.success && res.data.order) {
        const orderData = res.data.order;

        const safeSettings = [
          ...orderData.settingsOrder.filter((p) => SETTINGS_ITEMS_META[p]),
          ...DEFAULT_SETTINGS_ORDER.filter(
            (p) => !orderData.settingsOrder.includes(p)
          ),
        ];

        const safeInactive = Array.isArray(orderData.inactiveItems)
          ? orderData.inactiveItems
          : [];

        // Check if custom hierarchy exists in backend orderData
        let activeHierarchy = null;
        if (Array.isArray(orderData.hierarchy) && orderData.hierarchy.length > 0) {
          activeHierarchy = hydrateHierarchy(orderData.hierarchy);
        } else {
          try {
            const cached = localStorage.getItem("console_nav_order");
            if (cached) {
              const p = JSON.parse(cached);
              if (Array.isArray(p.hierarchy) && p.hierarchy.length > 0) {
                activeHierarchy = hydrateHierarchy(p.hierarchy);
              }
            }
          } catch {}
          if (!activeHierarchy) {
            activeHierarchy = DEFAULT_LMS_HIERARCHY;
          }
        }

        setSettingsOrder(safeSettings);
        setInactiveItems(safeInactive);
        setHierarchy(activeHierarchy);
        setInitialState({
          hierarchy: activeHierarchy,
          settingsOrder: safeSettings,
          inactiveItems: safeInactive,
        });

        try {
          localStorage.setItem(
            "console_nav_order",
            JSON.stringify({
              sidebarOrder: flattenHierarchy(activeHierarchy),
              settingsOrder: safeSettings,
              inactiveItems: safeInactive,
              hierarchy: serializeHierarchy(activeHierarchy),
            })
          );
        } catch {}
      } else {
        try {
          const cached = localStorage.getItem("console_nav_order");
          if (cached) {
            const parsed = JSON.parse(cached);
            const loadedSettings = Array.isArray(parsed.settingsOrder) ? parsed.settingsOrder : DEFAULT_SETTINGS_ORDER;
            const loadedInactive = Array.isArray(parsed.inactiveItems) ? parsed.inactiveItems : [];
            const loadedHierarchy = Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0
              ? hydrateHierarchy(parsed.hierarchy)
              : DEFAULT_LMS_HIERARCHY;

            setSettingsOrder(loadedSettings);
            setInactiveItems(loadedInactive);
            setHierarchy(loadedHierarchy);
            setInitialState({
              hierarchy: loadedHierarchy,
              settingsOrder: loadedSettings,
              inactiveItems: loadedInactive,
            });
          }
        } catch {}
      }
    } catch (err) {
      console.warn("Could not fetch remote console navigation order:", err);
      try {
        const cached = localStorage.getItem("console_nav_order");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0) {
            const h = hydrateHierarchy(parsed.hierarchy);
            setHierarchy(h);
            setInitialState((prev) => ({ ...prev, hierarchy: h }));
          }
        }
      } catch {}
    } finally {
      setLoadingNav(false);
    }
  }, []);

  // Fetch Raw Database Pages (for Datatable Tab)
  const fetchDbPages = useCallback(async () => {
    setLoadingDb(true);
    try {
      const res = await lmsAPI.getLmsPageStructure();
      if (res.data?.success) {
        setDbPages(res.data.pages || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error("Error fetching raw LMS pages:", err);
    } finally {
      setLoadingDb(false);
    }
  }, []);

  useEffect(() => {
    fetchConsoleNavOrder();
    fetchDbPages();
  }, [fetchConsoleNavOrder, fetchDbPages]);

  // Toggle expand/collapse for a main menu
  const toggleMenuExpand = (menuId) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  // Reordering: 1. Move Section Up / Down / Top / Bottom
  const moveSection = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= hierarchy.length || fromIndex === toIndex) return;
    setHierarchy((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  // Reordering: 2. Move Main Menu within its Section
  const moveMainMenu = (sectionIndex, fromIndex, toIndex) => {
    setHierarchy((prev) => {
      const next = [...prev];
      const section = { ...next[sectionIndex] };
      const menus = [...section.mainMenus];
      if (toIndex < 0 || toIndex >= menus.length || fromIndex === toIndex) return prev;
      const [moved] = menus.splice(fromIndex, 1);
      menus.splice(toIndex, 0, moved);
      section.mainMenus = menus;
      next[sectionIndex] = section;
      return next;
    });
  };

  // Reordering: Move Main Menu across Sections (drag menu into another section)
  const moveMainMenuCrossSection = (fromSecIdx, fromMenuIdx, toSecIdx, toMenuIdx = -1) => {
    setHierarchy((prev) => {
      const next = [...prev];
      const sourceSection = { ...next[fromSecIdx] };
      const sourceMenus = [...sourceSection.mainMenus];
      const [movedMenu] = sourceMenus.splice(fromMenuIdx, 1);
      sourceSection.mainMenus = sourceMenus;
      next[fromSecIdx] = sourceSection;

      const targetSection = { ...next[toSecIdx] };
      const targetMenus = [...targetSection.mainMenus];
      if (toMenuIdx === -1 || toMenuIdx >= targetMenus.length) {
        targetMenus.push(movedMenu);
      } else {
        targetMenus.splice(toMenuIdx, 0, movedMenu);
      }
      targetSection.mainMenus = targetMenus;
      next[toSecIdx] = targetSection;
      return next;
    });
  };

  // Reordering: 3. Move Submenu within its Main Menu
  const moveSubmenu = (sectionIndex, menuIndex, fromIndex, toIndex) => {
    setHierarchy((prev) => {
      const next = [...prev];
      const section = { ...next[sectionIndex] };
      const menus = [...section.mainMenus];
      const menu = { ...menus[menuIndex] };
      const subs = [...menu.submenus];
      if (toIndex < 0 || toIndex >= subs.length || fromIndex === toIndex) return prev;
      const [moved] = subs.splice(fromIndex, 1);
      subs.splice(toIndex, 0, moved);
      menu.submenus = subs;
      menus[menuIndex] = menu;
      section.mainMenus = menus;
      next[sectionIndex] = section;
      return next;
    });
  };

  // Reordering: Move Submenu / Tab across Main Menus (even across different sections!)
  const moveSubmenuCrossMenu = (fromSecIdx, fromMenuIdx, fromSubIdx, toSecIdx, toMenuIdx, toSubIdx = -1) => {
    setHierarchy((prev) => {
      const next = [...prev];
      const fromSection = { ...next[fromSecIdx] };
      const fromMenus = [...fromSection.mainMenus];
      const fromMenu = { ...fromMenus[fromMenuIdx] };
      const fromSubs = [...(fromMenu.submenus || [])];
      const [movedSub] = fromSubs.splice(fromSubIdx, 1);
      fromMenu.submenus = fromSubs;
      fromMenus[fromMenuIdx] = fromMenu;
      fromSection.mainMenus = fromMenus;
      next[fromSecIdx] = fromSection;

      const toSection = { ...next[toSecIdx] };
      const toMenus = [...toSection.mainMenus];
      const toMenu = { ...toMenus[toMenuIdx] };
      const toSubs = [...(toMenu.submenus || [])];
      if (toSubIdx === -1 || toSubIdx >= toSubs.length) {
        toSubs.push(movedSub);
      } else {
        toSubs.splice(toSubIdx, 0, movedSub);
      }
      toMenu.submenus = toSubs;
      toMenus[toMenuIdx] = toMenu;
      toSection.mainMenus = toMenus;
      next[toSecIdx] = toSection;
      return next;
    });
  };

  // Reordering: Settings Dropdown items
  const moveSettingsItem = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= settingsOrder.length || fromIndex === toIndex) return;
    setSettingsOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const moveSettingsToTop = (index) => {
    if (index === 0) return;
    moveSettingsItem(index, 0);
  };

  const moveSettingsToBottom = (index) => {
    if (index === settingsOrder.length - 1) return;
    moveSettingsItem(index, settingsOrder.length - 1);
  };

  // Toggle Active / Inactive for any section, main menu, or submenu
  const toggleItemActive = (key) => {
    setInactiveItems((prev) => {
      if (prev.includes(key)) {
        return prev.filter((p) => p !== key);
      } else {
        return [...prev, key];
      }
    });
  };

  // Reset to Default Order
  const handleResetDefaults = async () => {
    const confirmed = await showConfirm(
      "This will revert the sections, menus, submenus, and settings dropdown to their default positions and activate all items.",
      {
        title: "Reset Navigation Defaults?",
        confirmButtonText: "Yes, Reset Defaults",
        isDanger: false,
      }
    );

    if (confirmed) {
      setHierarchy(DEFAULT_LMS_HIERARCHY);
      setSettingsOrder([...DEFAULT_SETTINGS_ORDER]);
      setInactiveItems([]);
      try {
        localStorage.removeItem("console_nav_order");
        localStorage.removeItem("console_nav_hierarchy");
        localStorage.removeItem("console_nav_sidebar_order");
        localStorage.removeItem("console_nav_settings_order");
        localStorage.removeItem("console_nav_inactive_items");
      } catch {}
      showToast("Navigation hierarchy reset to factory defaults", "info");
    }
  };

  // Discard Unsaved Changes
  const handleDiscardChanges = () => {
    setHierarchy(initialState.hierarchy);
    setSettingsOrder(initialState.settingsOrder);
    setInactiveItems(initialState.inactiveItems || []);
    showToast("Unsaved changes discarded", "info");
  };

  // Save Console Navigation Order to Database & Broadcast to Live UI
  const handleSaveOrder = async () => {
    setSavingNav(true);
    const flatSidebar = flattenHierarchy(hierarchy);
    const serializedHierarchy = serializeHierarchy(hierarchy);

    const orderData = {
      sidebarOrder: flatSidebar,
      settingsOrder,
      inactiveItems,
      hierarchy: serializedHierarchy,
    };

    // 1. Immediately persist to localStorage for instant local responsiveness & page refresh persistence
    try {
      localStorage.setItem("console_nav_order", JSON.stringify(orderData));
      localStorage.setItem("console_nav_hierarchy", JSON.stringify(serializedHierarchy));
      localStorage.setItem(
        "console_nav_sidebar_order",
        JSON.stringify(flatSidebar)
      );
      localStorage.setItem(
        "console_nav_settings_order",
        JSON.stringify(settingsOrder)
      );
      localStorage.setItem(
        "console_nav_inactive_items",
        JSON.stringify(inactiveItems)
      );
    } catch (e) {
      console.error("Storage error:", e);
    }

    // 2. Dispatch events for immediate live reactive update without page refresh
    window.dispatchEvent(
      new CustomEvent("console-nav-order-updated", {
        detail: orderData,
      })
    );
    window.dispatchEvent(new Event("refreshSidebar"));

    // 3. Persist to Backend MySQL database
    try {
      const res = await lmsAPI.saveConsoleNavigationOrder(orderData);
      if (res.data?.success) {
        setInitialState({
          hierarchy,
          settingsOrder,
          inactiveItems,
        });

        showSuccess(
          "Navigation structure updated successfully! The sidebar and top settings dropdown have been updated."
        );
      } else {
        throw new Error(res.data?.error || res.data?.message || "Failed to save order");
      }
    } catch (err) {
      console.error("Error saving console navigation order to backend:", err);
      // Graceful fallback if backend endpoint returns 404
      if (err.response?.status === 404) {
        setInitialState({
          hierarchy,
          settingsOrder,
          inactiveItems,
        });
        showSuccess(
          "Navigation preferences saved successfully! (Note: Active in your session; deploy backend changes to enable multi-device sync)."
        );
      } else {
        showError(err.message || "Failed to save navigation order. Please try again.");
      }
    } finally {
      setSavingNav(false);
    }
  };

  // Raw Database Filters & Actions (Datatable View)
  const filteredDbPages = useMemo(() => {
    return dbPages.filter((item) => {
      const pName = (item.pagename || "").toLowerCase();
      const pUrl = (item.page_url || "").toLowerCase();
      const s = debouncedSearch.toLowerCase().trim();

      const matchesSearch = s === "" || pName.includes(s) || pUrl.includes(s);
      const matchesStatus =
        statusFilter === "all" || Number(item.status) === Number(statusFilter);
      const matchesCategory =
        categoryFilter === "all" ||
        Number(item.category) === Number(categoryFilter);

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [dbPages, debouncedSearch, statusFilter, categoryFilter]);

  const handleToggleDbStatus = async (item) => {
    const nextStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = nextStatus === 1 ? "Active" : "Inactive";

    const confirmed = await showConfirm(
      `Set status of "${item.pagename}" to ${actionText}?`,
      {
        title: `Set to ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: nextStatus === 0,
      }
    );
    if (!confirmed) return;

    setDbPages((prev) =>
      prev.map((p) =>
        (p.id || p.ID) === (item.id || item.ID)
          ? { ...p, status: nextStatus }
          : p
      )
    );

    try {
      await lmsAPI.updateLmsPageStructure(item.id || item.ID, {
        status: nextStatus,
      });
      fetchDbPages();
      window.dispatchEvent(new Event("refreshSidebar"));
      showSuccess(`"${item.pagename}" set to ${actionText}.`);
    } catch (err) {
      console.error("Failed to toggle status:", err);
      showError("Failed to update status in database.");
      fetchDbPages();
    }
  };

  const handleToggleDbAllot = async (item) => {
    const nextAllot = Number(item.allotstatus) === 1 ? 0 : 1;
    setDbPages((prev) =>
      prev.map((p) =>
        (p.id || p.ID) === (item.id || item.ID)
          ? { ...p, allotstatus: nextAllot }
          : p
      )
    );
    try {
      await lmsAPI.updateLmsPageStructure(item.id || item.ID, {
        allotstatus: nextAllot,
      });
    } catch (err) {
      console.error("Failed to toggle allot status:", err);
      fetchDbPages();
    }
  };

  const handleInlineSortChange = async (item, newSort) => {
    const trimmed = String(newSort).trim();
    if (!trimmed || trimmed === item.sort) return;

    setDbPages((prev) =>
      prev.map((p) =>
        (p.id || p.ID) === (item.id || item.ID) ? { ...p, sort: trimmed } : p
      )
    );

    try {
      await lmsAPI.updateLmsPageStructure(item.id || item.ID, { sort: trimmed });
      window.dispatchEvent(new Event("refreshSidebar"));
    } catch (err) {
      console.error("Failed to update sort:", err);
      showError("Failed to update sort order.");
      fetchDbPages();
    }
  };

  const handleDeleteDbPage = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to remove "${item.pagename}" from the database?`,
      {
        title: "Delete Page",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteLmsPageStructure(item.id || item.ID);
      showSuccess(`Page "${item.pagename}" removed.`);
      fetchDbPages();
      window.dispatchEvent(new Event("refreshSidebar"));
    } catch (err) {
      console.error("Failed to delete page:", err);
      showError("Could not remove page from database.");
    }
  };

  const handleBatchAction = async (action) => {
    if (selectedIds.length === 0) {
      showWarning("Please select at least one record.");
      return;
    }

    const actionText =
      action === "Delete"
        ? "delete"
        : action === "ON"
        ? "set to Active"
        : "set to Inactive";

    const confirmed = await showConfirm(
      `Are you sure you want to ${actionText} ${selectedIds.length} selected LMS page(s)?`,
      {
        title: `Confirm Batch Action`,
        confirmButtonText: `Yes, ${actionText}`,
        isDanger: action !== "ON",
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchLmsPageStructure(action, selectedIds);
      showSuccess(`Selected page(s) updated successfully.`);
      setSelectedIds([]);
      fetchDbPages();
      window.dispatchEvent(new Event("refreshSidebar"));
    } catch (err) {
      console.error("Batch action error:", err);
      showError("Failed to execute batch action.");
    }
  };

  const openEditModal = (item) => {
    setEditItem(item);
    setFormName(item.pagename || "");
    setFormUrl(item.page_url || "");
    setFormCategory(Number(item.category ?? 1));
    setFormSort(item.sort || "1.00");
    setFormStatus(Number(item.status ?? 1));
    setFormAllotStatus(Number(item.allotstatus ?? 1));
    setFormIcon(item.tab_icon || "fa fa-circle-o");
    setFormColor(item.icon_color || "#4f46e5");
    setIsEditModalOpen(true);
  };

  const openAddModal = () => {
    setFormName("");
    setFormUrl("");
    setFormCategory(1);
    setFormSort("1.00");
    setFormStatus(1);
    setFormAllotStatus(1);
    setFormIcon("fa fa-circle-o");
    setFormColor("#4f46e5");
    setIsAddModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem) return;

    try {
      await lmsAPI.updateLmsPageStructure(editItem.id || editItem.ID, {
        pagename: formName,
        page_url: formUrl,
        category: formCategory,
        sort: formSort,
        status: formStatus,
        allotstatus: formAllotStatus,
        tab_icon: formIcon,
        icon_color: formColor,
      });
      setIsEditModalOpen(false);
      showSuccess("Page updated successfully.");
      fetchDbPages();
      window.dispatchEvent(new Event("refreshSidebar"));
    } catch (err) {
      console.error("Failed to save edit:", err);
      showError("Failed to update page in database.");
    }
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    try {
      await lmsAPI.addLmsPageStructure({
        pagename: formName,
        page_url: formUrl,
        category: formCategory,
        sort: formSort,
        status: formStatus,
        allotstatus: formAllotStatus,
        tab_icon: formIcon,
        icon_color: formColor,
      });
      setIsAddModalOpen(false);
      showSuccess("New LMS Page added successfully.");
      fetchDbPages();
      window.dispatchEvent(new Event("refreshSidebar"));
    } catch (err) {
      console.error("Failed to add page:", err);
      showError("Failed to create page in database.");
    }
  };

  const pageActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        onClick={handleResetDefaults}
        disabled={savingNav}
        className="btn-dash-refresh"
        title="Reset all sections and menus to factory default order"
      >
        <RotateCcw size={15} />
        <span>Reset Defaults</span>
      </button>

      <button
        type="button"
        onClick={handleSaveOrder}
        disabled={savingNav}
        className="btn-dash-create"
        title="Save current navigation order and visibility"
      >
        {savingNav ? (
          <>
            <div
              style={{
                width: "14px",
                height: "14px",
                border: "2px solid #ffffff",
                borderTopColor: "transparent",
                borderRadius: "50%",
                animation: "spin 0.8s linear infinite",
              }}
            />
            <span>Saving...</span>
          </>
        ) : (
          <>
            <Save size={15} strokeWidth={2.5} />
            <span>Save Order</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Page Structure & Navigation Settings"
      pageName="Page Structure & Navigation Settings"
      icon={<SlidersHorizontal size={22} className="lead-page-title-icon" />}
      subtitle="Organize LMS sidebar hierarchy (Sections > Main Menus > Submenus) and configure header settings dropdown order."
      actions={pageActions}
    >
      <div className="console-settings-wrapper">
        {/* Navigation View Tab Switcher */}
        <div className="console-nav-tabs-bar">
          <button
            type="button"
            className={`console-nav-tab-btn ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            <SlidersHorizontal size={15} />
            <span>All Navigation (Dual View)</span>
          </button>
          <button
            type="button"
            className={`console-nav-tab-btn ${activeTab === "sidebar" ? "active" : ""}`}
            onClick={() => setActiveTab("sidebar")}
          >
            <LayoutDashboard size={15} />
            <span>Sidebar Hierarchy</span>
            <span className="console-tab-count-badge">{totalSidebarPagesCount}</span>
          </button>
          <button
            type="button"
            className={`console-nav-tab-btn ${activeTab === "settings" ? "active" : ""}`}
            onClick={() => setActiveTab("settings")}
          >
            <Settings size={15} />
            <span>Header Settings Dropdown</span>
            <span className="console-tab-count-badge">{settingsOrder.length}</span>
          </button>
          <button
            type="button"
            className={`console-nav-tab-btn ${activeTab === "datatable" ? "active" : ""}`}
            onClick={() => setActiveTab("datatable")}
          >
            <List size={15} />
            <span>Database Table (Raw Pages)</span>
            <span className="console-tab-count-badge">{stats.total || dbPages.length}</span>
          </button>
        </div>

        {/* Loading nav indicator */}
        {loadingNav ? (
          <div
            style={{
              padding: "60px 0",
              textAlign: "center",
              color: "#64748b",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                border: "3px solid #2563eb",
                borderTopColor: "transparent",
                borderRadius: "50%",
                animation: "spin 0.8s linear infinite",
                margin: "0 auto 12px",
              }}
            />
            <p style={{ fontSize: "14px", fontWeight: 500 }}>
              Loading console navigation configuration...
            </p>
          </div>
        ) : activeTab === "datatable" ? (
          /* ================= DATATABLE VIEW (RAW DATABASE MANAGEMENT) ================= */
          <div className="nav-tabs-custom">
            <div className="tab-content" style={{ padding: "16px" }}>
              <div className="box-header-toolbar">
                <table width="100%" border={0} cellPadding={0} cellSpacing={0}>
                  <tbody>
                    <tr>
                      <td>
                        <button
                          type="button"
                          className="btn-add-page"
                          onClick={openAddModal}
                        >
                          <PlusSquare size={14} />
                          <span>ADD NEW LMS PAGE</span>
                        </button>
                      </td>
                      <td align="right" style={{ fontSize: "12px" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <select
                            className="toolbar-search-input"
                            style={{ width: "160px", cursor: "pointer" }}
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                          >
                            <option value="all">All Menu Categories</option>
                            <option value="2">Section Headers (Cat: 2)</option>
                            <option value="1">Main Menus (Cat: 1)</option>
                            <option value="0">Sub Menus (Cat: 0)</option>
                          </select>

                          <div
                            style={{
                              position: "relative",
                              display: "inline-block",
                            }}
                          >
                            <input
                              type="text"
                              className="toolbar-search-input"
                              placeholder="Search page name, url..."
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                            />
                            <Search
                              size={13}
                              style={{
                                position: "absolute",
                                right: "8px",
                                top: "50%",
                                transform: "translateY(-50%)",
                                color: "#888",
                                pointerEvents: "none",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Stats Row */}
              <div className="small-boxes-row">
                <div
                  className="small-box-col"
                  onClick={() =>
                    setStatusFilter(statusFilter === 1 ? "all" : 1)
                  }
                >
                  <div
                    className={`small-box bg-green-gradient ${
                      statusFilter === 1 ? "selected-filter" : ""
                    }`}
                  >
                    <div className="inner">
                      Active Pages : <b>{stats.active}</b>
                    </div>
                  </div>
                </div>

                <div
                  className="small-box-col"
                  onClick={() =>
                    setStatusFilter(statusFilter === 0 ? "all" : 0)
                  }
                >
                  <div
                    className={`small-box bg-yellow-gradient ${
                      statusFilter === 0 ? "selected-filter" : ""
                    }`}
                  >
                    <div className="inner">
                      Inactive Pages : <b>{stats.inactive}</b>
                    </div>
                  </div>
                </div>

                <div
                  className="small-box-col"
                  onClick={() =>
                    setStatusFilter(statusFilter === 2 ? "all" : 2)
                  }
                >
                  <div
                    className={`small-box bg-red-gradient ${
                      statusFilter === 2 ? "selected-filter" : ""
                    }`}
                  >
                    <div className="inner">
                      Archive / Hidden : <b>{stats.archive}</b>
                    </div>
                  </div>
                </div>

                <div
                  className="small-box-col"
                  onClick={() => {
                    setStatusFilter("all");
                    setCategoryFilter("all");
                  }}
                >
                  <div className="small-box" style={{ background: "#4f46e5" }}>
                    <div className="inner">
                      Total LMS Pages : <b>{stats.total}</b>
                    </div>
                  </div>
                </div>
              </div>

              {/* Batch Action Toolbar */}
              {selectedIds.length > 0 && (
                <div className="batch-actions-bar">
                  <span style={{ fontSize: "12px", fontWeight: "bold" }}>
                    Selected ({selectedIds.length}):
                  </span>
                  <button
                    type="button"
                    className="batch-btn batch-btn-on"
                    onClick={() => handleBatchAction("ON")}
                  >
                    ON (Active)
                  </button>
                  <button
                    type="button"
                    className="batch-btn batch-btn-off"
                    onClick={() => handleBatchAction("OFF")}
                  >
                    OFF (Inactive)
                  </button>
                  <button
                    type="button"
                    className="batch-btn batch-btn-delete"
                    onClick={() => handleBatchAction("Delete")}
                  >
                    Delete
                  </button>
                </div>
              )}

              {/* The Data Table */}
              <div style={{ width: "100%", overflowX: "auto" }}>
                <table className="exact-php-table" cellPadding={1} cellSpacing={1}>
                  <thead>
                    <tr className="header-row">
                      <td style={{ width: "50px" }}>ID</td>
                      <td style={{ width: "45px" }}>
                        <input
                          type="checkbox"
                          checked={
                            filteredDbPages.length > 0 &&
                            selectedIds.length === filteredDbPages.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds(
                                filteredDbPages.map((p) => p.id || p.ID)
                              );
                            } else {
                              setSelectedIds([]);
                            }
                          }}
                        />
                      </td>
                      <td style={{ width: "80px" }}>Sort</td>
                      <td style={{ width: "95px", textAlign: "left", paddingLeft: "10px" }}>
                        Status
                      </td>
                      <td style={{ width: "95px", textAlign: "left", paddingLeft: "10px" }}>
                        Allot Status
                      </td>
                      <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                        Page Name
                      </td>
                      <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                        Page URL
                      </td>
                      <td style={{ width: "140px", textAlign: "left", paddingLeft: "10px" }}>
                        Menu Type
                      </td>
                      <td style={{ width: "100px" }}>Actions</td>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingDb ? (
                      <tr>
                        <td
                          colSpan={9}
                          style={{
                            textAlign: "center",
                            padding: "40px",
                            color: "#666",
                          }}
                        >
                          Loading LMS page structure...
                        </td>
                      </tr>
                    ) : filteredDbPages.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          style={{
                            textAlign: "center",
                            padding: "40px",
                            color: "#0000FF",
                            fontWeight: "bold",
                          }}
                        >
                          No LMS Pages Found Matching Filters!
                        </td>
                      </tr>
                    ) : (
                      filteredDbPages.map((item, index) => {
                        const itemId = item.id || item.ID;
                        const isSection = Number(item.category) === 2;
                        const rowClass =
                          index % 2 === 0 ? "row-white" : "row-ghost";

                        return (
                          <tr
                            key={itemId}
                            className={rowClass}
                            style={{
                              height: "32px",
                              textAlign: "center",
                              backgroundColor: isSection ? "#fdf4ff" : undefined,
                            }}
                          >
                            <td>
                              <b>{itemId}</b>
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(itemId)}
                                onChange={() =>
                                  setSelectedIds((prev) =>
                                    prev.includes(itemId)
                                      ? prev.filter((x) => x !== itemId)
                                      : [...prev, itemId]
                                  )
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                defaultValue={formatSort(item.sort)}
                                onBlur={(e) =>
                                  handleInlineSortChange(item, e.target.value)
                                }
                                style={{
                                  width: "55px",
                                  textAlign: "center",
                                  border: "1px solid #ccc",
                                  padding: "2px",
                                }}
                              />
                            </td>
                            <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                              <span
                                onClick={() => handleToggleDbStatus(item)}
                                style={{ cursor: "pointer" }}
                                title="Click to toggle status"
                              >
                                {Number(item.status) === 1 ? (
                                  <span style={{ color: "#009966", fontWeight: "bold" }}>
                                    Active
                                  </span>
                                ) : (
                                  <span style={{ color: "#dc2626", fontWeight: "bold" }}>
                                    Inactive
                                  </span>
                                )}
                              </span>
                            </td>
                            <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                              <span
                                onClick={() => handleToggleDbAllot(item)}
                                style={{ cursor: "pointer" }}
                                title="Click to toggle allot status"
                              >
                                {Number(item.allotstatus) === 1 ? (
                                  <span style={{ color: "#009966", fontWeight: "bold" }}>
                                    Allow
                                  </span>
                                ) : (
                                  <span style={{ color: "#dc2626", fontWeight: "bold" }}>
                                    Deny
                                  </span>
                                )}
                              </span>
                            </td>
                            <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                              <b>{item.pagename}</b>
                            </td>
                            <td
                              style={{
                                textAlign: "left",
                                paddingLeft: "10px",
                                fontFamily: "monospace",
                                fontSize: "12px",
                              }}
                            >
                              {item.page_url}
                            </td>
                            <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                              {Number(item.category) === 2 ? (
                                <span className="category-badge-section">
                                  Section Header
                                </span>
                              ) : Number(item.category) === 1 ? (
                                <span className="category-badge-main">
                                  Main Menu
                                </span>
                              ) : (
                                <span className="category-badge-sub">
                                  Submenu
                                </span>
                              )}
                            </td>
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="action-btn-edit"
                                  title="Edit Page"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDbPage(item)}
                                  className="action-btn-del"
                                  title="Delete Page"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* ================= DUAL COLUMN HIERARCHICAL NAVIGATION VIEW ================= */
          <div className="console-grid-cols">
            {/* COLUMN 1: SIDEBAR HIERARCHY (SECTIONS > MAIN MENUS > SUBMENUS) */}
            {(activeTab === "all" || activeTab === "sidebar") && (
              <div className="console-col-card">
                <div className="console-col-header">
                  <div className="console-col-title-box">
                    <div className="console-col-icon-box sidebar-theme">
                      <LayoutDashboard size={18} />
                    </div>
                    <div>
                      <h2 className="console-col-title">Sidebar Hierarchy Order</h2>
                      <p className="console-col-subtitle">
                        Sections &gt; Main Menus &gt; Submenus ({totalSidebarPagesCount} pages total)
                      </p>
                    </div>
                  </div>
                  <span className="console-col-tag sidebar-tag">Sidebar Tree</span>
                </div>

                <div className="console-col-list">
                  {hierarchy.map((section, secIdx) => {
                    const isSecFirst = secIdx === 0;
                    const isSecLast = secIdx === hierarchy.length - 1;
                    const isSecInactive = inactiveItems.includes(section.id);
                    const SectionIcon = section.icon || Layers;
                    const isSecDragging = dragItem?.type === "section" && dragItem.secIdx === secIdx;
                    const isSecDropTarget = dropTarget?.type === "section" && dropTarget.secIdx === secIdx;

                    return (
                      <div
                        key={section.id}
                        className={`console-hierarchy-section-block ${
                          isSecDragging ? "is-dragging" : ""
                        } ${isSecDropTarget ? "is-drag-target" : ""}`}
                        onDragOver={(e) => {
                          if (!dragItem) return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (dropTarget?.type !== "section" || dropTarget.secIdx !== secIdx) {
                            setDropTarget({ type: "section", secIdx });
                          }
                        }}
                        onDragLeave={(e) => {
                          e.stopPropagation();
                          if (dropTarget?.type === "section" && dropTarget.secIdx === secIdx) {
                            setDropTarget(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragItem?.type === "section") {
                            moveSection(dragItem.secIdx, secIdx);
                          } else if (dragItem?.type === "menu" && dragItem.secIdx !== secIdx) {
                            moveMainMenuCrossSection(dragItem.secIdx, dragItem.menuIdx, secIdx);
                          }
                          setDragItem(null);
                          setDropTarget(null);
                        }}
                      >
                        {/* 1. COMPACT & AESTHETIC SECTION DIVIDER (or Standalone Header) */}
                        {section.isStandalone ? (
                          <div className="console-compact-section-divider" style={{ borderLeftColor: "#475569" }}>
                            <div className="console-section-left-compact">
                              <div className="console-section-compact-pos">1</div>
                              <div className="console-section-compact-icon" style={{ backgroundColor: "#f1f5f9", color: "#334155" }}>
                                <LayoutDashboard size={14} />
                              </div>
                              <span className="console-section-compact-title">
                                STANDALONE DASHBOARD
                              </span>
                              <span className="console-section-tag-badge">TOP LEVEL</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragItem({ type: "section", secIdx });
                              e.dataTransfer.setData("text/plain", section.id);
                            }}
                            onDragEnd={() => {
                              setDragItem(null);
                              setDropTarget(null);
                            }}
                            className={`console-compact-section-divider ${
                              isSecInactive ? "is-inactive" : ""
                            }`}
                          >
                            <div className="console-section-left-compact">
                              <div className="console-drag-handle" title="Drag to reorder section">
                                <GripVertical size={14} />
                              </div>
                              <div className="console-section-compact-pos">
                                {secIdx + 1}
                              </div>
                              <div className="console-section-compact-icon">
                                <SectionIcon size={14} />
                              </div>
                              <span className="console-section-compact-title">
                                {section.name}
                              </span>
                              <span className="console-section-tag-badge">
                                SECTION • {section.mainMenus?.length || 0} MENUS
                              </span>
                              {isSecInactive && (
                                <span
                                  style={{
                                    fontSize: "10px",
                                    color: "#dc2626",
                                    fontWeight: 700,
                                  }}
                                >
                                  (Section Hidden)
                                </span>
                              )}
                            </div>

                            {/* Section Controls */}
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <button
                                type="button"
                                onClick={() => toggleItemActive(section.id)}
                                className={`console-status-btn console-section-compact-status-btn ${
                                  isSecInactive ? "inactive" : "active"
                                }`}
                                title={
                                  isSecInactive
                                    ? "Section is Inactive. Click to Activate."
                                    : "Section is Active. Click to Inactivate."
                                }
                              >
                                {isSecInactive ? (
                                  <>
                                    <EyeOff size={11} />
                                    <span>Inactive</span>
                                  </>
                                ) : (
                                  <>
                                    <Check size={11} />
                                    <span>Active</span>
                                  </>
                                )}
                              </button>

                              <div className="console-move-btns">
                                <button
                                  type="button"
                                  onClick={() => moveSection(secIdx, secIdx - 1)}
                                  disabled={isSecFirst}
                                  className="console-move-btn"
                                  title="Move section up"
                                >
                                  <ChevronUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveSection(secIdx, secIdx + 1)}
                                  disabled={isSecLast}
                                  className="console-move-btn"
                                  title="Move section down"
                                >
                                  <ChevronDown size={15} />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* 2. MAIN MENUS UNDER THIS SECTION */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "5px", paddingLeft: section.isStandalone ? "0" : "4px" }}>
                          {(section.mainMenus || []).map((menu, mIdx) => {
                            const MenuIcon = menu.icon || FolderOpen;
                            const isMenuFirst = mIdx === 0;
                            const isMenuLast = mIdx === section.mainMenus.length - 1;
                            const isMenuInactive = inactiveItems.includes(menu.id) || isSecInactive;
                            const isExpanded = expandedMenus[menu.id] ?? true;
                            const hasSubmenus = menu.submenus && menu.submenus.length > 0;
                            const isMenuDragging = dragItem?.type === "menu" && dragItem.secIdx === secIdx && dragItem.menuIdx === mIdx;
                            const isMenuDropTarget = dropTarget?.type === "menu" && dropTarget.secIdx === secIdx && dropTarget.menuIdx === mIdx;

                            return (
                              <div
                                key={menu.id}
                                className={`console-main-menu-wrap ${
                                  isMenuDropTarget ? "is-drag-target" : ""
                                }`}
                                onDragOver={(e) => {
                                  if (!dragItem) return;
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (dropTarget?.type !== "menu" || dropTarget.secIdx !== secIdx || dropTarget.menuIdx !== mIdx) {
                                    setDropTarget({ type: "menu", secIdx, menuIdx: mIdx });
                                  }
                                }}
                                onDragLeave={(e) => {
                                  e.stopPropagation();
                                  if (dropTarget?.type === "menu" && dropTarget.secIdx === secIdx && dropTarget.menuIdx === mIdx) {
                                    setDropTarget(null);
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (dragItem?.type === "menu") {
                                    if (dragItem.secIdx === secIdx) {
                                      moveMainMenu(secIdx, dragItem.menuIdx, mIdx);
                                    } else {
                                      moveMainMenuCrossSection(dragItem.secIdx, dragItem.menuIdx, secIdx, mIdx);
                                    }
                                  } else if (dragItem?.type === "submenu") {
                                    moveSubmenuCrossMenu(dragItem.secIdx, dragItem.menuIdx, dragItem.subIdx, secIdx, mIdx);
                                  }
                                  setDragItem(null);
                                  setDropTarget(null);
                                }}
                              >
                                {/* MAIN MENU CARD */}
                                <div
                                  draggable
                                  onDragStart={(e) => {
                                    e.stopPropagation();
                                    setDragItem({ type: "menu", secIdx, menuIdx: mIdx });
                                    e.dataTransfer.setData("text/plain", menu.id);
                                  }}
                                  onDragEnd={() => {
                                    setDragItem(null);
                                    setDropTarget(null);
                                  }}
                                  className={`console-main-menu-card ${
                                    isMenuDragging ? "is-dragging" : ""
                                  } ${
                                    isMenuInactive ? "is-inactive" : ""
                                  }`}
                                >
                                  <div className="console-main-menu-left">
                                    <div className="console-drag-handle" title="Drag to reorder menu or move between sections">
                                      <GripVertical size={15} />
                                    </div>

                                    <div className="console-main-menu-icon-box">
                                      <MenuIcon size={17} />
                                    </div>

                                    <div className="console-main-menu-info">
                                      <div className="console-main-menu-title">
                                        <span>{menu.name}</span>
                                        {hasSubmenus ? (
                                          <button
                                            type="button"
                                            onClick={() => toggleMenuExpand(menu.id)}
                                            className="console-toggle-sub-btn"
                                            title="Toggle Submenus"
                                          >
                                            <span className="console-main-menu-count-badge">
                                              {menu.submenus.length} Submenus
                                            </span>
                                            {isExpanded ? (
                                              <ChevronDown size={12} />
                                            ) : (
                                              <ChevronRight size={12} />
                                            )}
                                          </button>
                                        ) : (
                                          menu.url && menu.url !== "#" && (
                                            <span className="console-item-path" style={{ margin: 0 }}>
                                              {menu.url}
                                            </span>
                                          )
                                        )}

                                        {isMenuInactive && (
                                          <span style={{ fontSize: "10px", color: "#dc2626", fontWeight: 600 }}>
                                            (Hidden)
                                          </span>
                                        )}
                                      </div>
                                      {menu.description && (
                                        <p className="console-main-menu-desc">
                                          {menu.description}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {/* Main Menu Controls */}
                                  <div className="console-item-actions">
                                    <button
                                      type="button"
                                      onClick={() => toggleItemActive(menu.id)}
                                      className={`console-status-btn ${
                                        isMenuInactive ? "inactive" : "active"
                                      }`}
                                      title={
                                        isMenuInactive
                                          ? "Main Menu Inactive. Click to Activate."
                                          : "Main Menu Active. Click to Inactivate."
                                      }
                                    >
                                      {isMenuInactive ? (
                                        <>
                                          <EyeOff size={11} />
                                          <span>Inactive</span>
                                        </>
                                      ) : (
                                        <>
                                          <Check size={11} />
                                          <span>Active</span>
                                        </>
                                      )}
                                    </button>

                                    <div className="console-move-btns">
                                      <button
                                        type="button"
                                        onClick={() => moveMainMenu(secIdx, mIdx, mIdx - 1)}
                                        disabled={isMenuFirst}
                                        className="console-move-btn"
                                        title="Move main menu up"
                                      >
                                        <ChevronUp size={15} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveMainMenu(secIdx, mIdx, mIdx + 1)}
                                        disabled={isMenuLast}
                                        className="console-move-btn"
                                        title="Move main menu down"
                                      >
                                        <ChevronDown size={15} />
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* 3. SUBMENUS UNDER THIS MAIN MENU (NESTED HIERARCHY) */}
                                {hasSubmenus && isExpanded && (
                                  <div className="console-submenu-container">
                                    {menu.submenus.map((sub, sIdx) => {
                                      const SubIcon = sub.icon || FolderOpen;
                                      const isSubFirst = sIdx === 0;
                                      const isSubLast = sIdx === menu.submenus.length - 1;
                                      const isSubInactive =
                                        inactiveItems.includes(sub.url) ||
                                        inactiveItems.includes(sub.id) ||
                                        isMenuInactive;
                                      const isSubDragging =
                                        dragItem?.type === "submenu" &&
                                        dragItem.secIdx === secIdx &&
                                        dragItem.menuIdx === mIdx &&
                                        dragItem.subIdx === sIdx;
                                      const isSubDropTarget =
                                        dropTarget?.type === "submenu" &&
                                        dropTarget.secIdx === secIdx &&
                                        dropTarget.menuIdx === mIdx &&
                                        dropTarget.subIdx === sIdx;

                                      return (
                                        <div
                                          key={sub.id || sub.url}
                                          draggable
                                          onDragStart={(e) => {
                                            e.stopPropagation();
                                            setDragItem({ type: "submenu", secIdx, menuIdx: mIdx, subIdx: sIdx });
                                            e.dataTransfer.setData("text/plain", sub.id || sub.url);
                                          }}
                                          onDragOver={(e) => {
                                            if (!dragItem || dragItem.type !== "submenu") return;
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (
                                              dropTarget?.type !== "submenu" ||
                                              dropTarget.secIdx !== secIdx ||
                                              dropTarget.menuIdx !== mIdx ||
                                              dropTarget.subIdx !== sIdx
                                            ) {
                                              setDropTarget({ type: "submenu", secIdx, menuIdx: mIdx, subIdx: sIdx });
                                            }
                                          }}
                                          onDragLeave={(e) => {
                                            e.stopPropagation();
                                            if (
                                              dropTarget?.type === "submenu" &&
                                              dropTarget.secIdx === secIdx &&
                                              dropTarget.menuIdx === mIdx &&
                                              dropTarget.subIdx === sIdx
                                            ) {
                                              setDropTarget(null);
                                            }
                                          }}
                                          onDrop={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (dragItem?.type === "submenu") {
                                              if (dragItem.secIdx === secIdx && dragItem.menuIdx === mIdx) {
                                                moveSubmenu(secIdx, mIdx, dragItem.subIdx, sIdx);
                                              } else {
                                                moveSubmenuCrossMenu(dragItem.secIdx, dragItem.menuIdx, dragItem.subIdx, secIdx, mIdx, sIdx);
                                              }
                                            }
                                            setDragItem(null);
                                            setDropTarget(null);
                                          }}
                                          onDragEnd={() => {
                                            setDragItem(null);
                                            setDropTarget(null);
                                          }}
                                          className={`console-submenu-item ${
                                            isSubDragging ? "is-dragging" : ""
                                          } ${
                                            isSubDropTarget ? "is-drag-target" : ""
                                          } ${
                                            isSubInactive ? "is-inactive" : ""
                                          }`}
                                        >
                                          <div className="console-submenu-left">
                                            <div className="console-drag-handle" title="Drag to reorder tab/submenu">
                                              <GripVertical size={13} />
                                            </div>
                                            <div className="console-submenu-bullet">
                                              {sIdx + 1}
                                            </div>
                                            <div style={{ color: "#475569" }}>
                                              <SubIcon size={14} />
                                            </div>
                                            <span className="console-submenu-title">
                                              {sub.name}
                                            </span>
                                            <span className="console-submenu-path">
                                              {sub.url}
                                            </span>
                                            {sub.permission && (
                                              <span className="console-submenu-perm">
                                                {sub.permission}
                                              </span>
                                            )}
                                            {isSubInactive && (
                                              <span style={{ fontSize: "9.5px", color: "#dc2626", fontWeight: 600 }}>
                                                (Hidden)
                                              </span>
                                            )}
                                          </div>

                                          {/* Submenu Controls */}
                                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                            <button
                                              type="button"
                                              onClick={() => toggleItemActive(sub.url || sub.id)}
                                              className={`console-status-btn ${
                                                isSubInactive ? "inactive" : "active"
                                              }`}
                                              style={{ padding: "2px 7px", fontSize: "10.5px" }}
                                              title={
                                                isSubInactive
                                                  ? "Submenu Inactive. Click to Activate."
                                                  : "Submenu Active. Click to Inactivate."
                                              }
                                            >
                                              {isSubInactive ? (
                                                <>
                                                  <EyeOff size={10} />
                                                  <span>Inactive</span>
                                                </>
                                              ) : (
                                                <>
                                                  <Check size={10} />
                                                  <span>Active</span>
                                                </>
                                              )}
                                            </button>

                                            <div className="console-move-btns">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  moveSubmenu(secIdx, mIdx, sIdx, sIdx - 1)
                                                }
                                                disabled={isSubFirst}
                                                className="console-move-btn"
                                                style={{ padding: "3px" }}
                                                title="Move submenu up"
                                              >
                                                <ChevronUp size={13} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  moveSubmenu(secIdx, mIdx, sIdx, sIdx + 1)
                                                }
                                                disabled={isSubLast}
                                                className="console-move-btn"
                                                style={{ padding: "3px" }}
                                                title="Move submenu down"
                                              >
                                                <ChevronDown size={13} />
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* COLUMN 2: SETTINGS DROPDOWN ORDER */}
            {(activeTab === "all" || activeTab === "settings") && (
              <div className="console-col-card">
                <div className="console-col-header">
                  <div className="console-col-title-box">
                    <div className="console-col-icon-box settings-theme">
                      <Settings size={18} />
                    </div>
                    <div>
                      <h2 className="console-col-title">Settings Dropdown Order</h2>
                      <p className="console-col-subtitle">
                        Pages shown in the top header Settings menu (
                        {settingsOrder.length} items)
                      </p>
                    </div>
                  </div>
                  <span className="console-col-tag settings-tag">Dropdown</span>
                </div>

                <div className="console-col-list">
                  {settingsOrder.map((path, index) => {
                    const meta = SETTINGS_ITEMS_META[path] || {
                      path,
                      title: path,
                      icon: Settings,
                      description: path,
                    };
                    const Icon = meta.icon;
                    const isFirst = index === 0;
                    const isLast = index === settingsOrder.length - 1;
                    const isDragging = dragItem?.type === "settings" && dragItem.index === index;
                    const isDropTarget = dropTarget?.type === "settings" && dropTarget.index === index;
                    const isInactive = inactiveItems.includes(path);

                    return (
                      <div
                        key={path}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragItem({ type: "settings", index });
                          e.dataTransfer.setData("text/plain", path);
                        }}
                        onDragOver={(e) => {
                          if (!dragItem || dragItem.type !== "settings") return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (dropTarget?.type !== "settings" || dropTarget.index !== index) {
                            setDropTarget({ type: "settings", index });
                          }
                        }}
                        onDragLeave={(e) => {
                          e.stopPropagation();
                          if (dropTarget?.type === "settings" && dropTarget.index === index) {
                            setDropTarget(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragItem?.type === "settings") {
                            moveSettingsItem(dragItem.index, index);
                          }
                          setDragItem(null);
                          setDropTarget(null);
                        }}
                        onDragEnd={() => {
                          setDragItem(null);
                          setDropTarget(null);
                        }}
                        className={`console-item-row ${
                          isDragging ? "is-dragging" : ""
                        } ${
                          isDropTarget ? "is-drag-target" : ""
                        } ${isInactive ? "is-inactive" : ""}`}
                      >
                        <div className="console-item-left">
                          {/* Drag Handle */}
                          <div
                            className="console-drag-handle"
                            title="Drag to reorder"
                          >
                            <GripVertical size={16} />
                          </div>

                          {/* Position Badge */}
                          <div className="console-item-pos-badge settings-pos">
                            {index + 1}
                          </div>

                          {/* Icon Box */}
                          <div className="console-item-icon-box settings-icon-box">
                            <Icon size={18} />
                          </div>

                          {/* Title & Metadata */}
                          <div className="console-item-info">
                            <div className="console-item-title-row">
                              <p className="console-item-title">{meta.title}</p>
                              {meta.permission && (
                                <span className="console-item-perm">
                                  {meta.permission}
                                </span>
                              )}
                              {isInactive && (
                                <span
                                  style={{
                                    fontSize: "10px",
                                    color: "#dc2626",
                                    fontWeight: 600,
                                  }}
                                >
                                  (Hidden in Dropdown)
                                </span>
                              )}
                            </div>
                            <p className="console-item-path">{meta.path}</p>
                          </div>
                        </div>

                        {/* Controls (Active/Inactive Toggle + Move Buttons) */}
                        <div className="console-item-actions">
                          {/* Active / Inactive Button */}
                          <button
                            type="button"
                            onClick={() => toggleItemActive(path)}
                            className={`console-status-btn ${
                              isInactive ? "inactive" : "active"
                            }`}
                            title={
                              isInactive
                                ? "Currently Inactive. Click to Activate."
                                : "Currently Active. Click to Inactivate."
                            }
                          >
                            {isInactive ? (
                              <>
                                <EyeOff size={12} />
                                <span>Inactive</span>
                              </>
                            ) : (
                              <>
                                <Check size={12} />
                                <span>Active</span>
                              </>
                            )}
                          </button>

                          {/* Reorder Buttons */}
                          <div className="console-move-btns">
                            <button
                              type="button"
                              onClick={() => moveSettingsToTop(index)}
                              disabled={isFirst}
                              className="console-move-btn"
                              title="Move to top"
                            >
                              <ChevronsUp size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSettingsItem(index, index - 1)}
                              disabled={isFirst}
                              className="console-move-btn"
                              title="Move up"
                            >
                              <ChevronUp size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSettingsItem(index, index + 1)}
                              disabled={isLast}
                              className="console-move-btn"
                              title="Move down"
                            >
                              <ChevronDown size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSettingsToBottom(index)}
                              disabled={isLast}
                              className="console-move-btn"
                              title="Move to bottom"
                            >
                              <ChevronsDown size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Floating Save Bar when there are unsaved changes */}
        {hasUnsavedChanges && (
          <div className="console-floating-save-bar">
            <div className="console-floating-text">
              <span className="console-floating-dot" />
              <span>You have unsaved navigation order changes</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                onClick={handleDiscardChanges}
                className="console-floating-discard"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveOrder}
                disabled={savingNav}
                className="console-floating-save"
              >
                {savingNav ? (
                  <>
                    <div
                      style={{
                        width: "12px",
                        height: "12px",
                        border: "2px solid #ffffff",
                        borderTopColor: "transparent",
                        borderRadius: "50%",
                        animation: "spin 0.8s linear infinite",
                      }}
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save size={13} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Edit Modal (Datatable View) */}
        {isEditModalOpen && (
          <div className="exact-modal-overlay">
            <div className="exact-modal-dialog">
              <div className="exact-modal-header">
                <h3>EDIT LMS PAGE: {editItem?.pagename}</h3>
                <button
                  type="button"
                  className="exact-modal-close"
                  onClick={() => setIsEditModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveEdit}>
                <div className="exact-modal-body">
                  <div className="exact-form-group">
                    <label>Page Name *</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="exact-form-group">
                    <label>Page URL / Route *</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      value={formUrl}
                      onChange={(e) => setFormUrl(e.target.value)}
                      required
                    />
                  </div>
                  <div className="exact-form-group">
                    <label>Category Type</label>
                    <select
                      className="exact-form-select"
                      value={formCategory}
                      onChange={(e) => setFormCategory(Number(e.target.value))}
                    >
                      <option value={2}>Section Header (Category 2)</option>
                      <option value={1}>Main Menu (Category 1)</option>
                      <option value={0}>Sub Menu (Category 0)</option>
                    </select>
                  </div>
                  <div className="exact-form-group">
                    <label>Sort Order</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      value={formSort}
                      onChange={(e) => setFormSort(e.target.value)}
                    />
                  </div>
                </div>
                <div className="exact-modal-footer">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setIsEditModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-save">
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Modal (Datatable View) */}
        {isAddModalOpen && (
          <div className="exact-modal-overlay">
            <div className="exact-modal-dialog">
              <div className="exact-modal-header">
                <h3>ADD NEW LMS PAGE</h3>
                <button
                  type="button"
                  className="exact-modal-close"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveAdd}>
                <div className="exact-modal-body">
                  <div className="exact-form-group">
                    <label>Page Name *</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      placeholder="e.g. Course Directory"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="exact-form-group">
                    <label>Page URL / Route *</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      placeholder="e.g. /courses or #"
                      value={formUrl}
                      onChange={(e) => setFormUrl(e.target.value)}
                      required
                    />
                  </div>
                  <div className="exact-form-group">
                    <label>Category Type</label>
                    <select
                      className="exact-form-select"
                      value={formCategory}
                      onChange={(e) => setFormCategory(Number(e.target.value))}
                    >
                      <option value={1}>Main Menu (Category 1)</option>
                      <option value={2}>Section Header (Category 2)</option>
                      <option value={0}>Sub Menu (Category 0)</option>
                    </select>
                  </div>
                  <div className="exact-form-group">
                    <label>Sort Order</label>
                    <input
                      type="text"
                      className="exact-form-input"
                      value={formSort}
                      onChange={(e) => setFormSort(e.target.value)}
                    />
                  </div>
                </div>
                <div className="exact-modal-footer">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setIsAddModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-save">
                    Create Page
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Floating Save Alert Bar when unsaved changes exist */}
        {hasUnsavedChanges && (
          <div className="console-floating-save-bar">
            <div className="console-floating-left">
              <span className="console-floating-pulse" />
              <div>
                <p className="console-floating-title">
                  You have unsaved navigation changes
                </p>
                <p className="console-floating-desc">
                  Save to update the live sidebar and top settings dropdown.
                </p>
              </div>
            </div>
            <div className="console-floating-actions">
              <button
                type="button"
                onClick={handleDiscardChanges}
                disabled={savingNav}
                className="btn-dash-refresh"
                style={{ padding: "6px 12px", fontSize: "12.5px" }}
              >
                <RotateCcw size={13} />
                <span>Discard</span>
              </button>
              <button
                type="button"
                onClick={handleSaveOrder}
                disabled={savingNav}
                className="btn-dash-create"
                style={{ padding: "6px 16px", fontSize: "12.5px" }}
              >
                <Save size={13} strokeWidth={2.5} />
                <span>Save Now</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
