import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authAPI } from "../services/api";
const AuthContext = createContext(undefined);
export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [originalAdmin, setOriginalAdmin] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        const stored = localStorage.getItem("pahal_user");
        if (!stored) return null;
        try {
            const parsed = JSON.parse(stored);
            if (!parsed || !parsed.id) return null;
            const res = await authAPI.checkAuth();
            if (res.data && res.data.success && res.data.authenticated && res.data.user) {
                const freshUser = { ...parsed, ...res.data.user };
                setUser(freshUser);
                localStorage.setItem("pahal_user", JSON.stringify(freshUser));
                return freshUser;
            }
        } catch {
            // Keep existing session if check fails transiently
        }
        return null;
    }, []);

    useEffect(() => {
        const stored = localStorage.getItem("pahal_user");
        const storedAdmin = localStorage.getItem("pahal_original_admin");
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                setUser(parsed);
                // Dynamically fetch updated permissions from the database on session refresh
                if (parsed && parsed.id) {
                    refreshUser();
                }
            }
            catch { }
        }
        if (storedAdmin) {
            try {
                setOriginalAdmin(JSON.parse(storedAdmin));
            }
            catch { }
        }
        setLoading(false);
    }, [refreshUser]);

    // Sync updated permissions whenever tab regains focus or user permissions are updated
    useEffect(() => {
        const handleSync = () => {
            if (document.visibilityState === "hidden") return;
            refreshUser();
        };
        window.addEventListener("focus", handleSync);
        document.addEventListener("visibilitychange", handleSync);
        window.addEventListener("pahal-user-updated", handleSync);
        return () => {
            window.removeEventListener("focus", handleSync);
            document.removeEventListener("visibilitychange", handleSync);
            window.removeEventListener("pahal-user-updated", handleSync);
        };
    }, [refreshUser]);
    const login = async (contact, password, stayLogin) => {
        const res = await authAPI.login(contact, password, stayLogin);
        const u = res.data.user;
        setUser(u);
        localStorage.setItem("pahal_user", JSON.stringify(u));
        localStorage.removeItem("pahal_original_admin");
        setOriginalAdmin(null);
        window.dispatchEvent(new Event("pahal-user-updated"));
        return u;
    };
    const logout = async () => {
        try {
            await authAPI.logout();
        }
        catch { }
        setUser(null);
        setOriginalAdmin(null);
        localStorage.removeItem("pahal_user");
        localStorage.removeItem("pahal_original_admin");
    };
    const impersonateUser = async (targetUser) => {
        const currentActive = localStorage.getItem("pahal_user");
        let currentAdminObj = null;
        if (currentActive) {
            try {
                currentAdminObj = JSON.parse(currentActive);
            }
            catch { }
        }
        // Only set original admin if not already impersonating
        if (!localStorage.getItem("pahal_original_admin") && currentAdminObj) {
            localStorage.setItem("pahal_original_admin", JSON.stringify(currentAdminObj));
            setOriginalAdmin(currentAdminObj);
        }
        const payload = {
            id: targetUser.id,
            name: targetUser.name,
            contact: targetUser.contact || "",
            email: targetUser.email,
            role: targetUser.role || "Super Admin",
            type: targetUser.type || "Institute",
            admin: targetUser.admin ?? 0,
            pic: targetUser.pic,
            designation: targetUser.designation || "Super Admin",
            center: targetUser.center || "Delhi",
            branchid: targetUser.branchid,
            permissions: targetUser.permissions || "",
            institutename: targetUser.institutename,
            institute: targetUser.institute,
            collegelist: targetUser.collegelist,
            collegename: targetUser.collegename,
        };
        localStorage.setItem("pahal_user", JSON.stringify(payload));
        setUser(payload);
    };
    const stopImpersonation = () => {
        const storedAdmin = localStorage.getItem("pahal_original_admin");
        if (storedAdmin) {
            try {
                const adminObj = JSON.parse(storedAdmin);
                localStorage.setItem("pahal_user", JSON.stringify(adminObj));
                localStorage.removeItem("pahal_original_admin");
                setUser(adminObj);
                setOriginalAdmin(null);
                window.location.href = "/hrmembers";
                return;
            }
            catch { }
        }
        localStorage.removeItem("pahal_original_admin");
        setOriginalAdmin(null);
        window.location.href = "/dashboard";
    };
    const isImpersonating = !!originalAdmin || !!localStorage.getItem("pahal_original_admin");
    return (<AuthContext.Provider value={{
            user,
            loading,
            isImpersonating,
            originalAdmin,
            login,
            logout,
            refreshUser,
            impersonateUser,
            stopImpersonation,
        }}>
      {children}
    </AuthContext.Provider>);
};
export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx)
        throw new Error("useAuth must be used within AuthProvider");
    return ctx;
};
