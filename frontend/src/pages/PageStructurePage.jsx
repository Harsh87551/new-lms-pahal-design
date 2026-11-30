import React, { useState, useEffect, useMemo, useCallback } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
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
  List,
  Search,
  PlusSquare,
  X,
  Edit2,
  Layers,
  FolderOpen,
  Pencil,
  Power,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Code2,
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
  DEFAULT_INACTIVE_SIDEBAR_ITEMS,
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

export default function PageStructurePage({ coderMode = false }) {
  // Hierarchical Navigation Structure State (restored immediately from localStorage if available)
  const [hierarchy, setHierarchy] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0) {
          return hydrateHierarchy(parsed.hierarchy, parsed.deletedSectionIds);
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

  const [inactiveSidebarItems, setInactiveSidebarItems] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.inactiveSidebarItems)) {
          return parsed.inactiveSidebarItems;
        }
        if (Array.isArray(parsed.inactiveItems)) {
          return parsed.inactiveItems.filter(
            (p) => typeof p === "string" && !p.startsWith("settings:")
          );
        }
      }
    } catch {}
    return DEFAULT_INACTIVE_SIDEBAR_ITEMS;
  });

  const [inactiveSettingsItems, setInactiveSettingsItems] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.inactiveSettingsItems)) {
          return parsed.inactiveSettingsItems;
        }
        if (Array.isArray(parsed.inactiveItems)) {
          return parsed.inactiveItems
            .filter((p) => typeof p === "string" && p.startsWith("settings:"))
            .map((p) => p.replace("settings:", ""));
        }
      }
    } catch {}
    return [];
  });

  const [coderHiddenItems, setCoderHiddenItems] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.coderHiddenItems)) return parsed.coderHiddenItems;
      }
    } catch {}
    return [];
  });

  const [deletedSectionIds, setDeletedSectionIds] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.deletedSectionIds)) return parsed.deletedSectionIds;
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
          ? hydrateHierarchy(parsed.hierarchy, parsed.deletedSectionIds)
          : DEFAULT_LMS_HIERARCHY;
        const sideInactive = Array.isArray(parsed.inactiveSidebarItems)
          ? parsed.inactiveSidebarItems
          : (Array.isArray(parsed.inactiveItems)
              ? parsed.inactiveItems.filter((p) => typeof p === "string" && !p.startsWith("settings:"))
              : []);
        const setInactive = Array.isArray(parsed.inactiveSettingsItems)
          ? parsed.inactiveSettingsItems
          : (Array.isArray(parsed.inactiveItems)
              ? parsed.inactiveItems
                  .filter((p) => typeof p === "string" && p.startsWith("settings:"))
                  .map((p) => p.replace("settings:", ""))
              : []);

        return {
          hierarchy: h,
          settingsOrder: Array.isArray(parsed.settingsOrder) ? parsed.settingsOrder : DEFAULT_SETTINGS_ORDER,
          inactiveSidebarItems: sideInactive,
          inactiveSettingsItems: setInactive,
          coderHiddenItems: Array.isArray(parsed.coderHiddenItems) ? parsed.coderHiddenItems : [],
          deletedSectionIds: Array.isArray(parsed.deletedSectionIds) ? parsed.deletedSectionIds : [],
        };
      }
    } catch {}
    return {
      hierarchy: DEFAULT_LMS_HIERARCHY,
      settingsOrder: DEFAULT_SETTINGS_ORDER,
      inactiveSidebarItems: DEFAULT_INACTIVE_SIDEBAR_ITEMS,
      inactiveSettingsItems: [],
      coderHiddenItems: [],
      deletedSectionIds: [],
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

  // Navigation Hierarchy Edit Modal State
  const [structureModal, setStructureModal] = useState({
    isOpen: false,
    type: null, // "section", "menu", "submenu", "setting"
    item: null,
    secIdx: null,
    menuIdx: null,
    subIdx: null,
    name: "",
    url: "",
    description: "",
    permission: "",
    newMenuName: "",
    newMenuUrl: "",
    newMenuDesc: "",
    newSubName: "",
    newSubUrl: "",
    newSubPermission: "",
  });

  // State for editing a submenu directly inside the main menu modal
  const [editingSubIdx, setEditingSubIdx] = useState(null);
  const [editingSubData, setEditingSubData] = useState({ name: "", url: "", permission: "" });

  // Flat sidebar order computed from the current hierarchy
  const currentSidebarOrder = useMemo(() => {
    return flattenHierarchy(hierarchy);
  }, [hierarchy]);

  // Determine if there are unsaved order changes
  const hasUnsavedChanges = useMemo(() => {
    return (
      JSON.stringify(serializeHierarchy(hierarchy)) !==
        JSON.stringify(serializeHierarchy(initialState.hierarchy)) ||
      JSON.stringify(settingsOrder) !==
        JSON.stringify(initialState.settingsOrder) ||
      JSON.stringify([...inactiveSidebarItems].sort()) !==
        JSON.stringify([...(initialState.inactiveSidebarItems || [])].sort()) ||
      JSON.stringify([...inactiveSettingsItems].sort()) !==
        JSON.stringify([...(initialState.inactiveSettingsItems || [])].sort()) ||
      JSON.stringify([...coderHiddenItems].sort()) !==
        JSON.stringify([...(initialState.coderHiddenItems || [])].sort()) ||
      JSON.stringify([...deletedSectionIds].sort()) !==
        JSON.stringify([...(initialState.deletedSectionIds || [])].sort())
    );
  }, [
    hierarchy,
    settingsOrder,
    inactiveSidebarItems,
    inactiveSettingsItems,
    coderHiddenItems,
    deletedSectionIds,
    initialState,
  ]);

  const toggleCoderVisibility = (key) => {
    if (!key) return;
    setCoderHiddenItems((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // Filtered hierarchy & settings for Web Admin view (Coder Mode sees everything)
  const displayHierarchy = useMemo(() => {
    const hiddenSet = new Set(coderHiddenItems);
    return hierarchy
      .map((sec, secIdx) => {
        if (!coderMode && hiddenSet.has(sec.id)) return null;
        const menus = (sec.mainMenus || [])
          .map((menu, mIdx) => {
            if (!coderMode && (hiddenSet.has(menu.id) || (menu.url && menu.url !== "#" && hiddenSet.has(menu.url)))) {
              return null;
            }
            const subs = (menu.submenus || [])
              .map((sub, sIdx) => {
                if (!coderMode && (hiddenSet.has(sub.id) || (sub.url && hiddenSet.has(sub.url)))) {
                  return null;
                }
                return { ...sub, _origIdx: sIdx };
              })
              .filter(Boolean);
            return { ...menu, _origIdx: mIdx, submenus: subs };
          })
          .filter(Boolean);
        return { ...sec, _origIdx: secIdx, mainMenus: menus };
      })
      .filter(Boolean);
  }, [hierarchy, coderHiddenItems, coderMode]);

  const displaySettingsOrder = useMemo(() => {
    const hiddenSet = new Set(coderHiddenItems);
    return settingsOrder
      .map((path, idx) => ({ path, _origIdx: idx }))
      .filter((entry) => coderMode || !hiddenSet.has(entry.path));
  }, [settingsOrder, coderHiddenItems, coderMode]);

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

        const rawSidebarInactive = Array.isArray(orderData.inactiveSidebarItems)
          ? orderData.inactiveSidebarItems
          : (Array.isArray(orderData.inactiveItems)
              ? orderData.inactiveItems.filter(
                  (p) => typeof p === "string" && !p.startsWith("settings:")
                )
              : []);
        const safeSidebarInactive = rawSidebarInactive.filter((p) => p !== "section:crm");

        const safeSettingsInactive = Array.isArray(orderData.inactiveSettingsItems)
          ? orderData.inactiveSettingsItems
          : (Array.isArray(orderData.inactiveItems)
              ? orderData.inactiveItems
                  .filter((p) => typeof p === "string" && p.startsWith("settings:"))
                  .map((p) => p.replace("settings:", ""))
              : []);

        const remoteDeletedSections = Array.isArray(orderData.deletedSectionIds)
          ? orderData.deletedSectionIds
          : [];
        const remoteCoderHidden = Array.isArray(orderData.coderHiddenItems)
          ? orderData.coderHiddenItems
          : [];

        // Check if custom hierarchy exists in backend orderData
        let activeHierarchy = null;
        if (Array.isArray(orderData.hierarchy) && orderData.hierarchy.length > 0) {
          activeHierarchy = hydrateHierarchy(orderData.hierarchy, remoteDeletedSections);
        } else {
          try {
            const cached = localStorage.getItem("console_nav_order");
            if (cached) {
              const p = JSON.parse(cached);
              if (Array.isArray(p.hierarchy) && p.hierarchy.length > 0) {
                activeHierarchy = hydrateHierarchy(p.hierarchy, remoteDeletedSections);
              }
            }
          } catch {}
          if (!activeHierarchy) {
            activeHierarchy = DEFAULT_LMS_HIERARCHY;
          }
        }

        setSettingsOrder(safeSettings);
        setInactiveSidebarItems(safeSidebarInactive);
        setInactiveSettingsItems(safeSettingsInactive);
        setCoderHiddenItems(remoteCoderHidden);
        setDeletedSectionIds(remoteDeletedSections);
        setHierarchy(activeHierarchy);
        setInitialState({
          hierarchy: activeHierarchy,
          settingsOrder: safeSettings,
          inactiveSidebarItems: safeSidebarInactive,
          inactiveSettingsItems: safeSettingsInactive,
          coderHiddenItems: remoteCoderHidden,
          deletedSectionIds: remoteDeletedSections,
        });

        try {
          localStorage.setItem(
            "console_nav_order",
            JSON.stringify({
              sidebarOrder: flattenHierarchy(activeHierarchy),
              settingsOrder: safeSettings,
              inactiveSidebarItems: safeSidebarInactive,
              inactiveSettingsItems: safeSettingsInactive,
              inactiveItems: [
                ...safeSidebarInactive,
                ...safeSettingsInactive.map((p) => "settings:" + p),
              ],
              hierarchy: serializeHierarchy(activeHierarchy),
            })
          );
        } catch {}
      } else {
        try {
          const cached = localStorage.getItem("console_nav_order");
          if (cached) {
            const parsed = JSON.parse(cached);
            const loadedSettings = Array.isArray(parsed.settingsOrder)
              ? parsed.settingsOrder
              : DEFAULT_SETTINGS_ORDER;
            const loadedSidebarInactive = Array.isArray(parsed.inactiveSidebarItems)
              ? parsed.inactiveSidebarItems
              : (Array.isArray(parsed.inactiveItems)
                  ? parsed.inactiveItems.filter(
                      (p) => typeof p === "string" && !p.startsWith("settings:")
                    )
                  : []);
            const loadedSettingsInactive = Array.isArray(parsed.inactiveSettingsItems)
              ? parsed.inactiveSettingsItems
              : (Array.isArray(parsed.inactiveItems)
                  ? parsed.inactiveItems
                      .filter((p) => typeof p === "string" && p.startsWith("settings:"))
                      .map((p) => p.replace("settings:", ""))
                  : []);
            const loadedHierarchy =
              Array.isArray(parsed.hierarchy) && parsed.hierarchy.length > 0
                ? hydrateHierarchy(parsed.hierarchy)
                : DEFAULT_LMS_HIERARCHY;

            setSettingsOrder(loadedSettings);
            setInactiveSidebarItems(loadedSidebarInactive);
            setInactiveSettingsItems(loadedSettingsInactive);
            setHierarchy(loadedHierarchy);
            setInitialState({
              hierarchy: loadedHierarchy,
              settingsOrder: loadedSettings,
              inactiveSidebarItems: loadedSidebarInactive,
              inactiveSettingsItems: loadedSettingsInactive,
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

  // Toggle Active / Inactive for Section, Main Menu, or Submenu cleanly
  const toggleSectionActive = (section) => {
    const isCurrentlyInactive = inactiveSidebarItems.includes(section.id);
    setInactiveSidebarItems((prev) => {
      if (isCurrentlyInactive) {
        return prev.filter((p) => p !== section.id);
      }
      return prev.includes(section.id) ? prev : [...prev, section.id];
    });
  };

  const toggleMenuActive = (section, menu) => {
    const isSecInactive = inactiveSidebarItems.includes(section.id);
    const isCurrentlyInactive =
      inactiveSidebarItems.includes(menu.id) ||
      (menu.url && menu.url !== "#" && inactiveSidebarItems.includes(menu.url)) ||
      isSecInactive;

    setInactiveSidebarItems((prev) => {
      const nextSet = new Set(prev);
      if (isCurrentlyInactive) {
        // Activate this menu (and its submenus if they weren't individually hidden? Wait: remove menu.id and menu.url)
        nextSet.delete(menu.id);
        if (menu.url && menu.url !== "#") nextSet.delete(menu.url);
        // If parent section was inactive, activate the section while keeping sibling menus inactive
        if (nextSet.has(section.id)) {
          nextSet.delete(section.id);
          (section.mainMenus || []).forEach((sibling) => {
            if (sibling.id !== menu.id) {
              nextSet.add(sibling.id);
            }
          });
        }
      } else {
        nextSet.add(menu.id);
        if (menu.url && menu.url !== "#") nextSet.add(menu.url);
      }
      return Array.from(nextSet);
    });
  };

  const toggleSubmenuActive = (section, menu, sub) => {
    const isSecInactive = inactiveSidebarItems.includes(section.id);
    const isMenuInactive =
      inactiveSidebarItems.includes(menu.id) ||
      (menu.url && menu.url !== "#" && inactiveSidebarItems.includes(menu.url)) ||
      isSecInactive;
    const isCurrentlyInactive =
      inactiveSidebarItems.includes(sub.url) ||
      inactiveSidebarItems.includes(sub.id) ||
      isMenuInactive;

    setInactiveSidebarItems((prev) => {
      const nextSet = new Set(prev);
      if (isCurrentlyInactive) {
        if (sub.url) nextSet.delete(sub.url);
        if (sub.id) nextSet.delete(sub.id);

        // If parent menu was inactive, activate parent menu while keeping sibling submenus inactive
        const menuWasExplicitlyInactive = nextSet.has(menu.id) || (menu.url && menu.url !== "#" && nextSet.has(menu.url));
        if (menuWasExplicitlyInactive) {
          nextSet.delete(menu.id);
          if (menu.url && menu.url !== "#") nextSet.delete(menu.url);
          (menu.submenus || []).forEach((sibSub) => {
            if ((sibSub.id || sibSub.url) !== (sub.id || sub.url)) {
              nextSet.add(sibSub.url || sibSub.id);
            }
          });
        }

        // If parent section was inactive, activate section while keeping sibling main menus inactive
        if (nextSet.has(section.id)) {
          nextSet.delete(section.id);
          (section.mainMenus || []).forEach((sibling) => {
            if (sibling.id !== menu.id) {
              nextSet.add(sibling.id);
            } else if (!menuWasExplicitlyInactive) {
              // Also keep sibling submenus under this menu inactive if section was hiding everything
              (menu.submenus || []).forEach((sibSub) => {
                if ((sibSub.id || sibSub.url) !== (sub.id || sub.url)) {
                  nextSet.add(sibSub.url || sibSub.id);
                }
              });
            }
          });
        }
      } else {
        nextSet.add(sub.url || sub.id);
      }
      return Array.from(nextSet);
    });
  };

  // Toggle Active / Inactive for Settings Dropdown items
  const toggleSettingItemActive = (path) => {
    setInactiveSettingsItems((prev) => {
      if (prev.includes(path)) {
        return prev.filter((p) => p !== path);
      } else {
        return [...prev, path];
      }
    });
  };

  // Open Hierarchical Navigation Edit Modal
  const handleOpenStructureModal = (type, item, secIdx, menuIdx = null, subIdx = null) => {
    setStructureModal({
      isOpen: true,
      type,
      item,
      secIdx,
      menuIdx,
      subIdx,
      name: item?.name || item?.title || "",
      url: item?.url || item?.path || "",
      description: item?.description || "",
      permission: item?.permission || "",
      newMenuName: "",
      newMenuUrl: "",
      newMenuDesc: "",
      newSubName: "",
      newSubUrl: "",
      newSubPermission: "",
    });
  };

  const handleCloseStructureModal = () => {
    setEditingSubIdx(null);
    setStructureModal((prev) => ({ ...prev, isOpen: false }));
  };

  // Central helper to persist navigation state immediately to localStorage, live events, and backend MySQL database
  const persistNavigationState = async (
    targetHierarchy = hierarchy,
    targetSettingsOrder = settingsOrder,
    targetSidebarInactive = inactiveSidebarItems,
    targetSettingsInactive = inactiveSettingsItems,
    targetCoderHidden = coderHiddenItems,
    targetDeletedSections = deletedSectionIds
  ) => {
    const flatSidebar = flattenHierarchy(targetHierarchy);
    const serializedHierarchy = serializeHierarchy(targetHierarchy);

    const combinedLegacyInactive = [
      ...targetSidebarInactive,
      ...targetSettingsInactive.map((p) => "settings:" + p),
    ];

    const orderData = {
      sidebarOrder: flatSidebar,
      settingsOrder: targetSettingsOrder,
      inactiveSidebarItems: targetSidebarInactive,
      inactiveSettingsItems: targetSettingsInactive,
      inactiveItems: combinedLegacyInactive,
      coderHiddenItems: targetCoderHidden,
      deletedSectionIds: targetDeletedSections,
      hierarchy: serializedHierarchy,
    };

    // 1. Immediately persist to localStorage for instant local responsiveness & page refresh persistence
    try {
      localStorage.setItem("console_nav_order", JSON.stringify(orderData));
      localStorage.setItem("console_nav_hierarchy", JSON.stringify(serializedHierarchy));
      localStorage.setItem("console_nav_sidebar_order", JSON.stringify(flatSidebar));
      localStorage.setItem("console_nav_settings_order", JSON.stringify(targetSettingsOrder));
      localStorage.setItem("console_nav_inactive_items", JSON.stringify(combinedLegacyInactive));
      localStorage.setItem("console_nav_inactive_sidebar_items", JSON.stringify(targetSidebarInactive));
      localStorage.setItem("console_nav_inactive_settings_items", JSON.stringify(targetSettingsInactive));
    } catch (e) {
      console.error("Storage error:", e);
    }

    // 2. Dispatch events for immediate live reactive update in Sidebar & Topbar without page refresh
    window.dispatchEvent(
      new CustomEvent("console-nav-order-updated", {
        detail: orderData,
      })
    );
    window.dispatchEvent(new Event("refreshSidebar"));

    // 3. Persist to Backend MySQL database
    try {
      await lmsAPI.saveConsoleNavigationOrder(orderData);
    } catch (err) {
      console.warn("Could not save console navigation order to backend:", err);
    }

    // 4. Update initialState so the page recognizes the latest state as saved
    setInitialState({
      hierarchy: targetHierarchy,
      settingsOrder: targetSettingsOrder,
      inactiveSidebarItems: targetSidebarInactive,
      inactiveSettingsItems: targetSettingsInactive,
      coderHiddenItems: targetCoderHidden,
      deletedSectionIds: targetDeletedSections,
    });

    return orderData;
  };

  const handleSaveStructureEdit = async (e) => {
    e.preventDefault();
    const { type, secIdx, menuIdx, subIdx, name, url, description, permission } = structureModal;

    if (!name.trim()) {
      showError("Name is required");
      return;
    }

    let updatedHierarchy = null;

    setHierarchy((prevHierarchy) => {
      const nextHierarchy = [...prevHierarchy];
      if (type === "section" && nextHierarchy[secIdx]) {
        const sec = { ...nextHierarchy[secIdx] };
        sec.name = name.trim();
        if (structureModal.item?.mainMenus) {
          sec.mainMenus = structureModal.item.mainMenus;
        }
        nextHierarchy[secIdx] = sec;
      } else if (type === "menu" && nextHierarchy[secIdx]?.mainMenus?.[menuIdx]) {
        const sec = { ...nextHierarchy[secIdx] };
        const menus = [...sec.mainMenus];
        const menu = { ...menus[menuIdx] };
        menu.name = name.trim();
        menu.url = url.trim() || "#";
        menu.description = description ? description.trim() : "";
        if (permission !== undefined) {
          menu.permission = permission.trim();
        }
        if (structureModal.item?.submenus) {
          menu.submenus = structureModal.item.submenus;
        }
        menus[menuIdx] = menu;
        sec.mainMenus = menus;
        nextHierarchy[secIdx] = sec;
      } else if (type === "submenu" && nextHierarchy[secIdx]?.mainMenus?.[menuIdx]?.submenus?.[subIdx]) {
        const sec = { ...nextHierarchy[secIdx] };
        const menus = [...sec.mainMenus];
        const menu = { ...menus[menuIdx] };
        const subs = [...menu.submenus];
        const sub = { ...subs[subIdx] };
        sub.name = name.trim();
        sub.url = url.trim() || "#";
        sub.permission = permission.trim();
        subs[subIdx] = sub;
        menu.submenus = subs;
        menus[menuIdx] = menu;
        sec.mainMenus = menus;
        nextHierarchy[secIdx] = sec;
      }
      updatedHierarchy = nextHierarchy;
      return nextHierarchy;
    });

    handleCloseStructureModal();

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} name updated successfully.`);
  };

  const handleAddMenuToSection = async () => {
    const { secIdx, newMenuName, newMenuUrl, newMenuDesc } = structureModal;
    if (!newMenuName.trim()) {
      showWarning("Please enter a name for the new main menu");
      return;
    }

    const newMenuObj = {
      id: "menu:" + newMenuName.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Date.now(),
      name: newMenuName.trim(),
      url: newMenuUrl.trim() || "#",
      description: newMenuDesc.trim(),
      icon: FolderOpen,
      submenus: [],
    };

    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      sec.mainMenus = [...(sec.mainMenus || []), newMenuObj];
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => ({
      ...prev,
      item: {
        ...prev.item,
        mainMenus: [...(prev.item?.mainMenus || []), newMenuObj],
      },
      newMenuName: "",
      newMenuUrl: "",
      newMenuDesc: "",
    }));

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast(`Added main menu "${newMenuName}" to section.`);
  };

  const handleRemoveMenuFromSection = async (mIdx) => {
    const { secIdx } = structureModal;
    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      menus.splice(mIdx, 1);
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => {
      const nextMenus = [...(prev.item?.mainMenus || [])];
      nextMenus.splice(mIdx, 1);
      return {
        ...prev,
        item: { ...prev.item, mainMenus: nextMenus },
      };
    });

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast("Main menu removed from section.");
  };

  const handleAddSubmenuToMenu = async () => {
    const { secIdx, menuIdx, newSubName, newSubUrl, newSubPermission } = structureModal;
    if (!newSubName.trim()) {
      showWarning("Please enter a name for the submenu page");
      return;
    }
    if (!newSubUrl.trim()) {
      showWarning("Please enter a URL / Route for the submenu page");
      return;
    }

    const newSubObj = {
      id: newSubUrl.trim() || ("sub:" + newSubName.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Date.now()),
      name: newSubName.trim(),
      url: newSubUrl.trim(),
      permission: newSubPermission.trim(),
      icon: FolderOpen,
    };

    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      const menu = { ...menus[menuIdx] };
      menu.submenus = [...(menu.submenus || []), newSubObj];
      menus[menuIdx] = menu;
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => ({
      ...prev,
      item: {
        ...prev.item,
        submenus: [...(prev.item?.submenus || []), newSubObj],
      },
      newSubName: "",
      newSubUrl: "",
      newSubPermission: "",
    }));

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast(`Added submenu page "${newSubName}".`);
  };

  const handleRemoveSubmenuFromMenu = async (sIdx) => {
    const { secIdx, menuIdx } = structureModal;
    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      const menu = { ...menus[menuIdx] };
      const subs = [...(menu.submenus || [])];
      subs.splice(sIdx, 1);
      menu.submenus = subs;
      menus[menuIdx] = menu;
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => {
      const nextSubs = [...(prev.item?.submenus || [])];
      nextSubs.splice(sIdx, 1);
      return {
        ...prev,
        item: { ...prev.item, submenus: nextSubs },
      };
    });

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast("Submenu removed.");
  };

  const handleMoveMenuInSection = async (mIdx, direction) => {
    const { secIdx } = structureModal;
    const targetIdx = direction === "up" ? mIdx - 1 : mIdx + 1;
    const currentMenus = structureModal.item?.mainMenus || [];
    if (targetIdx < 0 || targetIdx >= currentMenus.length) return;

    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      const [moved] = menus.splice(mIdx, 1);
      menus.splice(targetIdx, 0, moved);
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => {
      const menus = [...(prev.item?.mainMenus || [])];
      const [moved] = menus.splice(mIdx, 1);
      menus.splice(targetIdx, 0, moved);
      return {
        ...prev,
        item: { ...prev.item, mainMenus: menus },
      };
    });

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }
  };

  const handleMoveSubmenuInMenu = async (sIdx, direction) => {
    const { secIdx, menuIdx } = structureModal;
    const targetIdx = direction === "up" ? sIdx - 1 : sIdx + 1;
    const currentSubs = structureModal.item?.submenus || [];
    if (targetIdx < 0 || targetIdx >= currentSubs.length) return;

    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      const menu = { ...menus[menuIdx] };
      const subs = [...(menu.submenus || [])];
      const [moved] = subs.splice(sIdx, 1);
      subs.splice(targetIdx, 0, moved);
      menu.submenus = subs;
      menus[menuIdx] = menu;
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => {
      const subs = [...(prev.item?.submenus || [])];
      const [moved] = subs.splice(sIdx, 1);
      subs.splice(targetIdx, 0, moved);
      return {
        ...prev,
        item: { ...prev.item, submenus: subs },
      };
    });

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }
  };

  const handleStartEditSubmenu = (sIdx, sub) => {
    setEditingSubIdx(sIdx);
    setEditingSubData({
      name: sub.name || "",
      url: sub.url || "",
      permission: sub.permission || "",
    });
  };

  const handleSaveSubmenuInline = async (sIdx) => {
    const { secIdx, menuIdx } = structureModal;
    if (!editingSubData.name.trim()) {
      showWarning("Submenu name cannot be empty");
      return;
    }

    let updatedHierarchy = null;
    setHierarchy((prev) => {
      const next = [...prev];
      const sec = { ...next[secIdx] };
      const menus = [...sec.mainMenus];
      const menu = { ...menus[menuIdx] };
      const subs = [...(menu.submenus || [])];
      subs[sIdx] = {
        ...subs[sIdx],
        name: editingSubData.name.trim(),
        url: editingSubData.url.trim() || "#",
        permission: editingSubData.permission.trim(),
      };
      menu.submenus = subs;
      menus[menuIdx] = menu;
      sec.mainMenus = menus;
      next[secIdx] = sec;
      updatedHierarchy = next;
      return next;
    });

    setStructureModal((prev) => {
      const subs = [...(prev.item?.submenus || [])];
      subs[sIdx] = {
        ...subs[sIdx],
        name: editingSubData.name.trim(),
        url: editingSubData.url.trim() || "#",
        permission: editingSubData.permission.trim(),
      };
      return {
        ...prev,
        item: { ...prev.item, submenus: subs },
      };
    });

    setEditingSubIdx(null);

    if (updatedHierarchy) {
      await persistNavigationState(updatedHierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
    }

    showToast("Submenu updated.");
  };

  const handleDeleteHierarchyItem = async (type, item, secIdx, menuIdx = null, subIdx = null) => {
    const itemName = item?.name || item?.title || "item";
    const confirmed = await showConfirm(
      coderMode
        ? `Are you sure you want to permanently remove ${type} "${itemName}" from the master navigation tree?`
        : `Are you sure you want to remove ${type} "${itemName}" from your page structure?`,
      {
        title: `Delete ${type.charAt(0).toUpperCase() + type.slice(1)}?`,
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    // Web Admin delete only hides the item from Web Admin view & sidebar; Coder Page Structure keeps everything intact
    if (!coderMode) {
      const targetKey = item?.id || item?.url || item?.path;
      if (targetKey) {
        setCoderHiddenItems((prev) => (prev.includes(targetKey) ? prev : [...prev, targetKey]));
        if (type === "setting") {
          setInactiveSettingsItems((prev) => (prev.includes(targetKey) ? prev : [...prev, targetKey]));
        } else {
          setInactiveSidebarItems((prev) => (prev.includes(targetKey) ? prev : [...prev, targetKey]));
        }
      }
      showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} "${itemName}" removed from Web Admin view.`);
      return;
    }

    if (type === "section") {
      if (item?.id) {
        setDeletedSectionIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      }
      setHierarchy((prev) => {
        const next = [...prev];
        next.splice(secIdx, 1);
        return next;
      });
      showToast(`Section "${itemName}" deleted.`);
    } else if (type === "menu") {
      setHierarchy((prev) => {
        const next = [...prev];
        const sec = { ...next[secIdx] };
        const menus = [...sec.mainMenus];
        menus.splice(menuIdx, 1);
        sec.mainMenus = menus;
        next[secIdx] = sec;
        return next;
      });
      showToast(`Main menu "${itemName}" deleted.`);
    } else if (type === "submenu") {
      setHierarchy((prev) => {
        const next = [...prev];
        const sec = { ...next[secIdx] };
        const menus = [...sec.mainMenus];
        const menu = { ...menus[menuIdx] };
        const subs = [...(menu.submenus || [])];
        subs.splice(subIdx, 1);
        menu.submenus = subs;
        menus[menuIdx] = menu;
        sec.mainMenus = menus;
        next[secIdx] = sec;
        return next;
      });
      showToast(`Submenu "${itemName}" deleted.`);
    } else if (type === "setting") {
      setSettingsOrder((prev) => prev.filter((p, idx) => idx !== secIdx));
      showToast(`Setting "${itemName}" deleted.`);
    }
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
      const defHierarchy = DEFAULT_LMS_HIERARCHY;
      const defSettings = [...DEFAULT_SETTINGS_ORDER];
      const defInactiveSidebar = [...DEFAULT_INACTIVE_SIDEBAR_ITEMS];
      setHierarchy(defHierarchy);
      setSettingsOrder(defSettings);
      setInactiveSidebarItems(defInactiveSidebar);
      setInactiveSettingsItems([]);
      setCoderHiddenItems([]);
      setDeletedSectionIds([]);
      await persistNavigationState(defHierarchy, defSettings, defInactiveSidebar, [], [], []);
      showSuccess("Navigation hierarchy restored to factory defaults!");
    }
  };

  // Discard Unsaved Changes
  const handleDiscardChanges = () => {
    setHierarchy(initialState.hierarchy);
    setSettingsOrder(initialState.settingsOrder);
    setInactiveSidebarItems(initialState.inactiveSidebarItems || []);
    setInactiveSettingsItems(initialState.inactiveSettingsItems || []);
    setCoderHiddenItems(initialState.coderHiddenItems || []);
    setDeletedSectionIds(initialState.deletedSectionIds || []);
    showToast("Unsaved changes discarded", "info");
  };

  // Save Console Navigation Order to Database & Broadcast to Live UI
  const handleSaveOrder = async () => {
    setSavingNav(true);
    try {
      await persistNavigationState(hierarchy, settingsOrder, inactiveSidebarItems, inactiveSettingsItems);
      showSuccess(
        "Navigation structure updated successfully! The sidebar and top settings dropdown have been updated."
      );
    } catch (err) {
      console.error("Error saving console navigation order to backend:", err);
      showError(err.message || "Failed to save navigation order. Please try again.");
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
        ) : (
          /* ================= DUAL COLUMN HIERARCHICAL NAVIGATION VIEW ================= */
          <div className="console-grid-cols">
            {/* COLUMN 1: SIDEBAR HIERARCHY (SECTIONS > MAIN MENUS > SUBMENUS) */}
            <div className="console-col-card">
              <div style={{ display: "none" }}>
                {false && (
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
                            <td style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                className={`cv-action-btn ${
                                  Number(item.status) === 1
                                    ? "cv-action-power-active"
                                    : "cv-action-power-inactive"
                                }`}
                                onClick={() => handleToggleDbStatus(item)}
                                title={
                                  Number(item.status) === 1
                                    ? "Active. Click to Inactivate."
                                    : "Inactive. Click to Activate."
                                }
                              >
                                <Power size={13} />
                              </button>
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
                            <td>dummy</td>
                          </tr>
                        )}
              </div>
                <div className="console-col-header">
                  <div className="console-col-title-box">
                    <div className="console-col-icon-box sidebar-theme">
                      {coderMode ? <Code2 size={18} /> : <LayoutDashboard size={18} />}
                    </div>
                    <div>
                      <h2 className="console-col-title">
                        {coderMode ? "Coder Page Structure Console" : "Sidebar Hierarchy Order"}
                      </h2>
                      <p className="console-col-subtitle">
                        {coderMode
                          ? `Full tree (${totalSidebarPagesCount} pages) • ${coderHiddenItems.length} hidden from Web Admin`
                          : `Sections > Main Menus > Submenus (${totalSidebarPagesCount} pages total)`}
                      </p>
                    </div>
                  </div>
                  <span className="console-col-tag sidebar-tag">
                    {coderMode ? "Coder Control" : "Sidebar Tree"}
                  </span>
                </div>

                {coderMode && (
                  <div
                    style={{
                      margin: "0 16px 12px",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      background: "linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)",
                      border: "1px solid #c7d2fe",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      fontSize: "12px",
                      color: "#312e81",
                    }}
                  >
                    <span>
                      <strong>Coder Mode:</strong> Use <Eye size={12} style={{ display: "inline", verticalAlign: "middle" }} /> to control what Web Admin sees on <code>/page-structure-lms</code>, or <Trash2 size={12} style={{ display: "inline", verticalAlign: "middle" }} /> to delete items. Click <strong>Save</strong> to apply.
                    </span>
                  </div>
                )}

                <div className="console-col-list">
                  {displayHierarchy.map((section, dispSecIdx) => {
                    const secIdx = section._origIdx ?? dispSecIdx;
                    const isSecFirst = dispSecIdx === 0;
                    const isSecLast = dispSecIdx === displayHierarchy.length - 1;
                    const isSecInactive = inactiveSidebarItems.includes(section.id);
                    const isSecCoderHidden = coderHiddenItems.includes(section.id);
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

                            {/* Section Controls: Edit, Power (Active/Inactive), Delete, and Move */}
                            <div className="cv-actions-row">
                              <button
                                type="button"
                                className="cv-action-btn cv-action-edit"
                                onClick={() => handleOpenStructureModal("section", section, secIdx)}
                                title="Edit Section & Manage Menus Inside"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className={`cv-action-btn ${
                                  isSecInactive ? "cv-action-power-inactive" : "cv-action-power-active"
                                }`}
                                onClick={() => toggleSectionActive(section)}
                                title={
                                  isSecInactive
                                    ? "Section is Inactive. Click to Activate."
                                    : "Section is Active. Click to Inactivate."
                                }
                              >
                                <Power size={13} />
                              </button>
                              {coderMode && (
                                <>
                                  <button
                                    type="button"
                                    className={`cv-action-btn ${
                                      isSecCoderHidden ? "cv-action-power-inactive" : "cv-action-power-active"
                                    }`}
                                    onClick={() => toggleCoderVisibility(section.id)}
                                    title={
                                      isSecCoderHidden
                                        ? "Hidden from Web Admin. Click to show in Web Admin Page Structure."
                                        : "Visible to Web Admin. Click to hide from Web Admin Page Structure."
                                    }
                                  >
                                    {isSecCoderHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                                  </button>
                                  <button
                                    type="button"
                                    className="cv-action-btn cv-action-delete"
                                    onClick={() => handleDeleteHierarchyItem("section", section, secIdx)}
                                    title="Delete Section"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}

                              <div className="console-move-btns">
                                <button
                                  type="button"
                                  onClick={() => moveSection(secIdx, secIdx - 1)}
                                  disabled={isSecFirst}
                                  className="console-move-btn"
                                  title="Move section up"
                                >
                                  <ChevronUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveSection(secIdx, secIdx + 1)}
                                  disabled={isSecLast}
                                  className="console-move-btn"
                                  title="Move section down"
                                >
                                  <ChevronDown size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* 2. MAIN MENUS UNDER THIS SECTION */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "5px", paddingLeft: section.isStandalone ? "0" : "4px" }}>
                          {(section.mainMenus || []).map((menu, dispMIdx) => {
                            const mIdx = menu._origIdx ?? dispMIdx;
                            const MenuIcon = menu.icon || FolderOpen;
                            const isMenuFirst = dispMIdx === 0;
                            const isMenuLast = dispMIdx === section.mainMenus.length - 1;
                            const isMenuInactive = inactiveSidebarItems.includes(menu.id) || isSecInactive;
                            const isMenuCoderHidden = coderHiddenItems.includes(menu.id) || (menu.url && menu.url !== "#" && coderHiddenItems.includes(menu.url));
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

                                  {/* Main Menu Controls: Edit, Power, Delete, and Move */}
                                  <div className="cv-actions-row">
                                    <button
                                      type="button"
                                      className="cv-action-btn cv-action-edit"
                                      onClick={() => handleOpenStructureModal("menu", menu, secIdx, mIdx)}
                                      title="Edit Main Menu & Add Submenu Pages Inside"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className={`cv-action-btn ${
                                        isMenuInactive ? "cv-action-power-inactive" : "cv-action-power-active"
                                      }`}
                                      onClick={() => toggleMenuActive(section, menu)}
                                      title={
                                        isMenuInactive
                                          ? "Main Menu Inactive. Click to Activate."
                                          : "Main Menu Active. Click to Inactivate."
                                      }
                                    >
                                      <Power size={13} />
                                    </button>
                                    {coderMode && (
                                      <button
                                        type="button"
                                        className={`cv-action-btn ${
                                          isMenuCoderHidden ? "cv-action-power-inactive" : "cv-action-power-active"
                                        }`}
                                        onClick={() => toggleCoderVisibility(menu.id || menu.url)}
                                        title={
                                          isMenuCoderHidden
                                            ? "Hidden from Web Admin. Click to show in Web Admin Page Structure."
                                            : "Visible to Web Admin. Click to hide from Web Admin Page Structure."
                                        }
                                      >
                                        {isMenuCoderHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="cv-action-btn cv-action-delete"
                                      onClick={() => handleDeleteHierarchyItem("menu", menu, secIdx, mIdx)}
                                      title="Delete Main Menu"
                                    >
                                      <Trash2 size={13} />
                                    </button>

                                    <div className="console-move-btns">
                                      <button
                                        type="button"
                                        onClick={() => moveMainMenu(secIdx, mIdx, mIdx - 1)}
                                        disabled={isMenuFirst}
                                        className="console-move-btn"
                                        title="Move main menu up"
                                      >
                                        <ChevronUp size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveMainMenu(secIdx, mIdx, mIdx + 1)}
                                        disabled={isMenuLast}
                                        className="console-move-btn"
                                        title="Move main menu down"
                                      >
                                        <ChevronDown size={14} />
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* 3. SUBMENUS UNDER THIS MAIN MENU (NESTED HIERARCHY) */}
                                {hasSubmenus && isExpanded && (
                                  <div className="console-submenu-container">
                                    {menu.submenus.map((sub, dispSIdx) => {
                                      const sIdx = sub._origIdx ?? dispSIdx;
                                      const SubIcon = sub.icon || FolderOpen;
                                      const isSubFirst = dispSIdx === 0;
                                      const isSubLast = dispSIdx === menu.submenus.length - 1;
                                      const isSubInactive =
                                        inactiveSidebarItems.includes(sub.url) ||
                                        inactiveSidebarItems.includes(sub.id) ||
                                        isMenuInactive;
                                      const isSubCoderHidden =
                                        coderHiddenItems.includes(sub.id) ||
                                        (sub.url && coderHiddenItems.includes(sub.url));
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

                                          {/* Submenu Controls: Edit, Power, Delete, and Move */}
                                          <div className="cv-actions-row">
                                            <button
                                              type="button"
                                              className="cv-action-btn cv-action-edit"
                                              onClick={() => handleOpenStructureModal("submenu", sub, secIdx, mIdx, sIdx)}
                                              title="Edit Submenu Page"
                                            >
                                              <Pencil size={11} />
                                            </button>
                                            <button
                                              type="button"
                                              className={`cv-action-btn ${
                                                isSubInactive ? "cv-action-power-inactive" : "cv-action-power-active"
                                              }`}
                                              onClick={() => toggleSubmenuActive(section, menu, sub)}
                                              title={
                                                isSubInactive
                                                  ? "Submenu Inactive. Click to Activate."
                                                  : "Submenu Active. Click to Inactivate."
                                              }
                                            >
                                              <Power size={11} />
                                            </button>
                                            {coderMode && (
                                              <button
                                                type="button"
                                                className={`cv-action-btn ${
                                                  isSubCoderHidden ? "cv-action-power-inactive" : "cv-action-power-active"
                                                }`}
                                                onClick={() => toggleCoderVisibility(sub.id || sub.url)}
                                                title={
                                                  isSubCoderHidden
                                                    ? "Hidden from Web Admin. Click to show in Web Admin Page Structure."
                                                    : "Visible to Web Admin. Click to hide from Web Admin Page Structure."
                                                }
                                              >
                                                {isSubCoderHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              className="cv-action-btn cv-action-delete"
                                              onClick={() => handleDeleteHierarchyItem("submenu", sub, secIdx, mIdx, sIdx)}
                                              title="Delete Page / Submenu"
                                            >
                                              <Trash2 size={11} />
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

            {/* COLUMN 2: SETTINGS DROPDOWN ORDER */}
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
                  {displaySettingsOrder.map(({ path, _origIdx: index }, dispIdx) => {
                    const meta = SETTINGS_ITEMS_META[path] || {
                      path,
                      title: path,
                      icon: Settings,
                      description: path,
                    };
                    const Icon = meta.icon;
                    const isFirst = dispIdx === 0;
                    const isLast = dispIdx === displaySettingsOrder.length - 1;
                    const isSettingCoderHidden = coderHiddenItems.includes(path);
                    const isDragging = dragItem?.type === "settings" && dragItem.index === index;
                    const isDropTarget = dropTarget?.type === "settings" && dropTarget.index === index;
                    const isInactive = inactiveSettingsItems.includes(path);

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

                        {/* Controls: Edit, Power, Delete, and Move */}
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => handleOpenStructureModal("setting", meta, index)}
                            title="Edit Settings Item"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className={`cv-action-btn ${
                              isInactive ? "cv-action-power-inactive" : "cv-action-power-active"
                            }`}
                            onClick={() => toggleSettingItemActive(path)}
                            title={
                              isInactive
                                ? "Currently Inactive. Click to Activate."
                                : "Currently Active. Click to Inactivate."
                            }
                          >
                            <Power size={13} />
                          </button>
                          {coderMode && (
                            <>
                              <button
                                type="button"
                                className={`cv-action-btn ${
                                  isSettingCoderHidden ? "cv-action-power-inactive" : "cv-action-power-active"
                                }`}
                                onClick={() => toggleCoderVisibility(path)}
                                title={
                                  isSettingCoderHidden
                                    ? "Hidden from Web Admin. Click to show in Web Admin Page Structure."
                                    : "Visible to Web Admin. Click to hide from Web Admin Page Structure."
                                }
                              >
                                {isSettingCoderHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                              <button
                                type="button"
                                className="cv-action-btn cv-action-delete"
                                onClick={() => handleDeleteHierarchyItem("setting", meta, index)}
                                title="Delete Setting Item"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}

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
          </div>
        )}

        {/* ================= HIERARCHICAL NAVIGATION STRUCTURE EDIT MODAL ================= */}
        {structureModal.isOpen && (
          <div className="nav-edit-modal-backdrop" onClick={handleCloseStructureModal}>
            <div
              className="nav-edit-modal-box"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="nav-edit-modal-header">
                <div className="nav-edit-modal-title">
                  <Pencil size={15} style={{ color: "#2563eb" }} />
                  <span>
                    Edit {structureModal.type === "section"
                      ? "Section Header"
                      : structureModal.type === "menu"
                      ? "Main Menu"
                      : structureModal.type === "submenu"
                      ? "Submenu Page"
                      : "Settings Item"}
                  </span>
                  <span className="nav-edit-modal-badge">
                    {structureModal.type}
                  </span>
                </div>
                <button
                  type="button"
                  className="exact-modal-close"
                  onClick={handleCloseStructureModal}
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSaveStructureEdit}>
                <div className="nav-edit-modal-body">
                  {/* Basic Name field */}
                  <div className="exact-form-group">
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
                      Title / Display Name *
                    </label>
                    <input
                      type="text"
                      className="exact-form-input"
                      value={structureModal.name}
                      onChange={(e) =>
                        setStructureModal((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="e.g. Courses & Batches"
                      required
                    />
                  </div>

                  {structureModal.type !== "section" && (
                    <div className="exact-form-group">
                      <label style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
                        Route / URL
                      </label>
                      <input
                        type="text"
                        className="exact-form-input"
                        value={structureModal.url}
                        onChange={(e) =>
                          setStructureModal((prev) => ({ ...prev, url: e.target.value }))
                        }
                        placeholder="e.g. /courses or #"
                      />
                    </div>
                  )}

                  {structureModal.type === "menu" && (
                    <div className="exact-form-group">
                      <label style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
                        Menu Description (Optional)
                      </label>
                      <input
                        type="text"
                        className="exact-form-input"
                        value={structureModal.description}
                        onChange={(e) =>
                          setStructureModal((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        placeholder="e.g. Manage courses and curriculum"
                      />
                    </div>
                  )}

                  {(structureModal.type === "menu" || structureModal.type === "submenu") && (
                    <div className="exact-form-group">
                      <label style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
                        Permission / Access Role (Optional)
                      </label>
                      <input
                        type="text"
                        className="exact-form-input"
                        value={structureModal.permission}
                        onChange={(e) =>
                          setStructureModal((prev) => ({
                            ...prev,
                            permission: e.target.value,
                          }))
                        }
                        placeholder="e.g. classes:read or users:manage"
                      />
                    </div>
                  )}

                  {/* 1. SECTION EDIT: MANAGE MAIN MENUS INSIDE THIS SECTION */}
                  {structureModal.type === "section" && (
                    <div className="nav-edit-section-card">
                      <div className="nav-edit-section-card-title">
                        <span>Main Menus in this Section ({structureModal.item?.mainMenus?.length || 0})</span>
                      </div>

                      {/* List existing main menus */}
                      <div className="nav-edit-items-list">
                        {(structureModal.item?.mainMenus || []).length === 0 ? (
                          <div style={{ padding: "8px", fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>
                            No main menus inside this section yet.
                          </div>
                        ) : (
                          structureModal.item.mainMenus.map((m, mIdx) => (
                            <div key={m.id || mIdx} className="nav-edit-sub-item-row">
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
                                <FolderOpen size={14} style={{ color: "#2563eb", flexShrink: 0 }} />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600, color: "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {m.name}
                                  </div>
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    {m.url || "#"} • {m.submenus?.length || 0} submenus
                                  </div>
                                </div>
                              </div>
                              <div className="nav-edit-sub-item-actions">
                                <button
                                  type="button"
                                  className="nav-edit-sub-btn"
                                  disabled={mIdx === 0}
                                  onClick={() => handleMoveMenuInSection(mIdx, "up")}
                                  title="Move Up"
                                >
                                  <ChevronUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="nav-edit-sub-btn"
                                  disabled={mIdx === ((structureModal.item?.mainMenus?.length || 1) - 1)}
                                  onClick={() => handleMoveMenuInSection(mIdx, "down")}
                                  title="Move Down"
                                >
                                  <ChevronDown size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="nav-edit-sub-btn delete"
                                  onClick={() => handleRemoveMenuFromSection(mIdx)}
                                  title="Remove Main Menu from Section"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Add new main menu form */}
                      <div className="nav-add-nested-form">
                        <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569" }}>
                          + Add Main Menu inside this Section
                        </div>
                        <div className="nav-add-nested-grid">
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px" }}
                            placeholder="Menu Name (e.g. Tests & Quizzes)"
                            value={structureModal.newMenuName}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newMenuName: e.target.value,
                              }))
                            }
                          />
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px" }}
                            placeholder="Menu Route (e.g. /tests or #)"
                            value={structureModal.newMenuUrl}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newMenuUrl: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px", flex: 1 }}
                            placeholder="Short description (optional)"
                            value={structureModal.newMenuDesc}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newMenuDesc: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={handleAddMenuToSection}
                            className="btn-dash-create"
                            style={{ padding: "6px 14px", fontSize: "12px", whiteSpace: "nowrap" }}
                          >
                            <Plus size={13} />
                            <span>Add Menu</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. MAIN MENU EDIT: MANAGE SUBMENU PAGES INSIDE THIS MENU */}
                  {structureModal.type === "menu" && (
                    <div className="nav-edit-section-card">
                      <div className="nav-edit-section-card-title">
                        <span>Submenu Pages inside this Menu ({structureModal.item?.submenus?.length || 0})</span>
                      </div>

                      {/* List existing submenus with full edit, reorder & delete support */}
                      <div className="nav-edit-items-list">
                        {(structureModal.item?.submenus || []).length === 0 ? (
                          <div style={{ padding: "8px", fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>
                            No submenus inside this main menu.
                          </div>
                        ) : (
                          structureModal.item.submenus.map((s, sIdx) => (
                            <div key={s.id || sIdx} className="nav-edit-sub-item-row">
                              {editingSubIdx === sIdx ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%" }}>
                                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                                    <input
                                      type="text"
                                      className="exact-form-input"
                                      style={{ fontSize: "12px", padding: "4px 8px" }}
                                      placeholder="Submenu Name"
                                      value={editingSubData.name}
                                      onChange={(e) =>
                                        setEditingSubData((prev) => ({ ...prev, name: e.target.value }))
                                      }
                                    />
                                    <input
                                      type="text"
                                      className="exact-form-input"
                                      style={{ fontSize: "12px", padding: "4px 8px" }}
                                      placeholder="Route / URL"
                                      value={editingSubData.url}
                                      onChange={(e) =>
                                        setEditingSubData((prev) => ({ ...prev, url: e.target.value }))
                                      }
                                    />
                                  </div>
                                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                    <input
                                      type="text"
                                      className="exact-form-input"
                                      style={{ fontSize: "12px", padding: "4px 8px", flex: 1 }}
                                      placeholder="Permission (optional)"
                                      value={editingSubData.permission}
                                      onChange={(e) =>
                                        setEditingSubData((prev) => ({ ...prev, permission: e.target.value }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn"
                                      style={{ color: "#059669", borderColor: "#a7f3d0" }}
                                      onClick={() => handleSaveSubmenuInline(sIdx)}
                                      title="Save Submenu"
                                    >
                                      <Check size={13} strokeWidth={2.5} />
                                    </button>
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn"
                                      onClick={() => setEditingSubIdx(null)}
                                      title="Cancel"
                                    >
                                      <X size={13} />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
                                    <FolderOpen size={14} style={{ color: "#0284c7", flexShrink: 0 }} />
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontWeight: 600, color: "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {s.name}
                                      </div>
                                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                                        {s.url || "#"} {s.permission ? `• [${s.permission}]` : ""}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="nav-edit-sub-item-actions">
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn"
                                      disabled={sIdx === 0}
                                      onClick={() => handleMoveSubmenuInMenu(sIdx, "up")}
                                      title="Move Up"
                                    >
                                      <ChevronUp size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn"
                                      disabled={sIdx === ((structureModal.item?.submenus?.length || 1) - 1)}
                                      onClick={() => handleMoveSubmenuInMenu(sIdx, "down")}
                                      title="Move Down"
                                    >
                                      <ChevronDown size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn"
                                      onClick={() => handleStartEditSubmenu(sIdx, s)}
                                      title="Edit Submenu Details"
                                    >
                                      <Pencil size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="nav-edit-sub-btn delete"
                                      onClick={() => handleRemoveSubmenuFromMenu(sIdx)}
                                      title="Remove Submenu Page from Menu"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      {/* Add new submenu form */}
                      <div className="nav-add-nested-form">
                        <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569" }}>
                          + Add Submenu Page inside this Menu
                        </div>
                        <div className="nav-add-nested-grid">
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px" }}
                            placeholder="Page Name (e.g. Batch Master)"
                            value={structureModal.newSubName}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newSubName: e.target.value,
                              }))
                            }
                          />
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px" }}
                            placeholder="Page URL (e.g. /batch-master)"
                            value={structureModal.newSubUrl}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newSubUrl: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <input
                            type="text"
                            className="exact-form-input"
                            style={{ fontSize: "12px", padding: "6px 10px", flex: 1 }}
                            placeholder="Permission / Key (optional, e.g. batch.manage)"
                            value={structureModal.newSubPermission}
                            onChange={(e) =>
                              setStructureModal((prev) => ({
                                ...prev,
                                newSubPermission: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={handleAddSubmenuToMenu}
                            className="btn-dash-create"
                            style={{ padding: "6px 14px", fontSize: "12px", whiteSpace: "nowrap" }}
                          >
                            <Plus size={13} />
                            <span>Add Submenu</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="nav-edit-modal-footer">
                  <button
                    type="button"
                    className="btn-dash-refresh"
                    onClick={handleCloseStructureModal}
                    style={{ padding: "7px 14px", fontSize: "12.5px" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-dash-create"
                    style={{ padding: "7px 18px", fontSize: "12.5px" }}
                  >
                    <Save size={13} strokeWidth={2.5} />
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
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
                    <Select
                      options={[
                        { value: 2, label: "Section Header (Category 2)" },
                        { value: 1, label: "Main Menu (Category 1)" },
                        { value: 0, label: "Sub Menu (Category 0)" },
                      ]}
                      value={
                        formCategory === 2
                          ? { value: 2, label: "Section Header (Category 2)" }
                          : formCategory === 0
                            ? { value: 0, label: "Sub Menu (Category 0)" }
                            : { value: 1, label: "Main Menu (Category 1)" }
                      }
                      onChange={(opt) => setFormCategory(Number(opt?.value ?? 2))}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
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
                    <Select
                      options={[
                        { value: 1, label: "Main Menu (Category 1)" },
                        { value: 2, label: "Section Header (Category 2)" },
                        { value: 0, label: "Sub Menu (Category 0)" },
                      ]}
                      value={
                        formCategory === 2
                          ? { value: 2, label: "Section Header (Category 2)" }
                          : formCategory === 0
                            ? { value: 0, label: "Sub Menu (Category 0)" }
                            : { value: 1, label: "Main Menu (Category 1)" }
                      }
                      onChange={(opt) => setFormCategory(Number(opt?.value ?? 1))}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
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
