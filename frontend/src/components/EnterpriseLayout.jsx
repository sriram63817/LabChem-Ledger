import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
    Activity, ArchiveRestore, Bell, BookOpenCheck, ChartNoAxesCombined,
    ClipboardList, FileText, FlaskConical, LayoutDashboard, LogOut,
    Menu, Settings2, ShieldAlert, Users, X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";

const navigation = [
    { section: "Overview", items: [{ label: "Dashboard", path: "/dashboard", icon: LayoutDashboard }] },
    { section: "Laboratory", items: [
        { label: "Chemical & Batch Inventory", path: "/chemicals", icon: FlaskConical, roles: ["admin"] },
        { label: "Usage", path: "/usage", icon: Activity, roles: ["admin", "lab_staff"] },
        { label: "Disposal", path: "/disposals", icon: ClipboardList, roles: ["admin", "lab_staff", "safety_officer"] },
        { label: "Safety Management", path: "/safety", icon: ShieldAlert },
        { label: "SDS Management", path: "/documents", icon: BookOpenCheck },
        { label: "Laboratory Alerts", path: "/alerts", icon: Bell }
    ] },
    { section: "Administration", items: [
        { label: "User Management", path: "/users", icon: Users, roles: ["admin"] },
        { label: "Automation", path: "/automation", icon: Settings2, roles: ["admin", "safety_officer"] },
        { label: "Reports", path: "/reports", icon: ChartNoAxesCombined, roles: ["admin"] },
        { label: "Activity Logs", path: "/audit-logs", icon: FileText, roles: ["admin"] },
        { label: "Backups", path: "/backups", icon: ArchiveRestore, roles: ["admin"] },
        { label: "Support", path: "/support", icon: BookOpenCheck }
    ] }
];

const titles = Object.fromEntries(navigation.flatMap((group) => group.items.map((item) => [item.path, item.label])));

export default function EnterpriseLayout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [alerts, setAlerts] = useState([]);
    const [toast, setToast] = useState(null);
    const [showAlerts, setShowAlerts] = useState(false);
    const [cleared, setCleared] = useState([]);
    const userId = user?.id || user?._id;

    const notificationButtonRef = useRef(null);
    const notificationPanelRef = useRef(null);

    const loadNotifications = useCallback(async () => {
        try {
            const [alertsResponse, notificationResponse, disposalResponse, indicationResponse] = await Promise.all([
                API.get("/alerts"), API.get("/notifications"), API.get("/disposals?status=Requested"), API.get("/disposal-indications")
            ]);
            const data = alertsResponse.data.alerts || {};
            const chemicalAlerts = [
                ...(data.expiredBatches || []).map((item) => ({ id: item.alertKey, title: "Expired chemical batch", detail: `${item.chemical?.chemicalName || "Chemical"}, ${item.batchNumber}`, level: "critical" })),
                ...(data.expiringBatches || []).map((item) => ({ id: item.alertKey, title: "Expiry approaching", detail: `${item.chemical?.chemicalName || "Chemical"}, ${item.batchNumber}`, level: "warning" })),
                ...(data.lowStockAlerts || []).map((item) => ({ id: item.alertKey, title: "Low stock", detail: `${item.chemical?.chemicalName || "Chemical"}: ${item.availableStock} ${item.unit} remaining`, level: "warning" }))
            ];
            const disposalAlerts = ["admin", "safety_officer"].includes(user?.role)
                ? (disposalResponse.data.disposals || []).filter((item) => item.status === "Requested" || (user?.role === "safety_officer" && item.status === "Approved")).map((item) => ({
                    id: item._id,
                    title: item.status === "Approved" ? "Approved disposal request" : "Pending disposal request",
                    detail: `Disposal ID: ${item._id}`,
                    level: "warning",
                    destinationPage: "/disposals"
                }))
                : [];
            const indicationAlerts = user?.role === "admin"
                ? (indicationResponse.data.indications || []).filter((item) => item.status === "Pending").map((item) => ({
                    id: item._id,
                    title: "Staff disposal indication",
                    detail: `${item.reportedBy?.name || "Lab staff"}: ${item.chemical?.chemicalName || "Chemical"}, batch ${item.batch?.batchNumber || "-"} (${item.quantity} ${item.unit})`,
                    level: "warning",
                    destinationPage: "/disposals"
                }))
                : [];
            const notices = (notificationResponse.data.notifications || []).map((item) => {
                const title = (item.title || "").toLowerCase();
                return {
                    id: item._id,
                    title: item.title,
                    detail: item.detail,
                    level: item.level,
                    destinationPage: item.destinationPage || item.route || item.link || (title.includes("disposal") ? "/disposals" : ""),
                    note: true
                };
            });
            const combined = [...notices, ...chemicalAlerts, ...disposalAlerts, ...indicationAlerts];
            setAlerts(combined);

            const clearKey = `labchem-nav-cleared-${userId}`;
            const seenKey = `labchem-seen-ids-${userId}`;
            let previouslyCleared = [];
            let seen = [];
            try { previouslyCleared = JSON.parse(localStorage.getItem(clearKey) || "[]"); } catch { previouslyCleared = []; }
            try { seen = JSON.parse(sessionStorage.getItem(seenKey) || "[]"); } catch { seen = []; }
            if (!Array.isArray(previouslyCleared)) previouslyCleared = [];
            if (!Array.isArray(seen)) seen = [];
            previouslyCleared = previouslyCleared.filter((id) => combined.some((item) => item.id === id));
            setCleared(previouslyCleared);
            localStorage.setItem(clearKey, JSON.stringify(previouslyCleared));
            const fresh = notices.filter((item) => !seen.includes(item.id));
            if (fresh.length) {
                setToast(fresh[0]);
                sessionStorage.setItem(seenKey, JSON.stringify([...new Set([...seen, ...fresh.map((item) => item.id)])]));
            }
        } catch { /* The page remains usable if notifications are temporarily unavailable. */ }
    }, [userId, user?.role]);

    useEffect(() => {
        loadNotifications();
        const timer = window.setInterval(loadNotifications, 10000);
        const refresh = () => loadNotifications();
        window.addEventListener("labchem-alerts-changed", refresh);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("labchem-alerts-changed", refresh);
        };
    }, [loadNotifications]);

    useEffect(() => {
        if (!toast) return undefined;
        const timeout = window.setTimeout(() => setToast(null), 6500);
        return () => window.clearTimeout(timeout);
    }, [toast]);

    const visibleAlerts = useMemo(() => alerts.filter((item) => !cleared.includes(item.id)), [alerts, cleared]);
    const clearNavigationAlert = (items) => {
        const key = `labchem-nav-cleared-${userId}`;
        const next = [...new Set([...cleared, ...items.map((item) => item.id)])];
        localStorage.setItem(key, JSON.stringify(next));
        setCleared(next);
        setToast(null);
    };

    const signOut = async () => {
        await logout();
        navigate("/login", { replace: true });
    };

    const currentTitle = titles[location.pathname] || "Laboratory Workspace";
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    useEffect(() => {
        if (!showAlerts) return undefined;

        const closeOnOutsideClick = (event) => {
            if (notificationPanelRef.current?.contains(event.target)) return;
            if (notificationButtonRef.current?.contains(event.target)) return;
            setShowAlerts(false);
        };

        const closeOnEscape = (event) => {
            if (event.key === "Escape") setShowAlerts(false);
        };

        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [showAlerts]);

    useEffect(() => {
        setShowAlerts(false);
    }, [location.pathname]);

    const openNotification = (item) => {
        clearNavigationAlert([item]);
        setShowAlerts(false);

        const title = (item.title || "").trim().toLowerCase();
        const detail = (item.detail || "").toLowerCase();

        if (item.route) {
            navigate(item.route);
            return;
        }

        if (title === "disposal accepted" || title === "disposal rejected" || title === "pending disposal request" || title === "new disposal indication" || title === "staff disposal indication" || title.includes("disposal")) {
            navigate("/disposals");
            return;
        }

        if (title.includes("chemical") || title.includes("stock") || title.includes("expiry") || title.includes("expired") || title.includes("expiring") || detail.includes("batch") && detail.includes("chemical")) {
            navigate("/chemicals");
            return;
        }

        if (title.includes("safety") || title.includes("incident") || title.includes("training") || title.includes("inspection") || title.includes("ppe")) {
            navigate("/safety");
            return;
        }

        if (title.includes("document") || title.includes("sds") || detail.includes("document") || detail.includes("sds")) {
            navigate("/documents");
            return;
        }

        navigate("/alerts");
    };

    return <MotionConfig reducedMotion="user">
        <motion.div data-page={location.pathname.split("/")[1]} className={`app-shell ${mobileOpen ? "navigation-open" : ""}`} initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: prefersReducedMotion ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
            <aside className="app-sidebar">
                <NavLink className="app-brand" to="/dashboard" onClick={() => setMobileOpen(false)}><span className="app-brand-icon"><FlaskConical size={20}/></span><span>LabChem <b>Ledger</b></span></NavLink>
                <div className="sidebar-user"><span className="user-avatar">{(user?.name || "U").slice(0, 1).toUpperCase()}</span><span><b>{user?.name || "User"}</b><small>{String(user?.role || "").replaceAll("_", " ")}</small></span></div>
                <nav className="app-navigation" aria-label="Main navigation">{navigation.map((group) => {
                    const items = group.items.filter((item) => !item.roles || item.roles.includes(user?.role));
                    if (!items.length) return null;
                    return <section className="nav-group" key={group.section}><div className="nav-section-label">{group.section}</div>{items.map(({ label, path, icon: Icon }) => <NavLink key={path} to={path} onClick={() => setMobileOpen(false)}><Icon size={18} aria-hidden="true"/><span>{label}</span></NavLink>)}</section>;
                })}</nav>
                <div className="sidebar-footer"><div className="connection-indicator"><span/> Secure laboratory workspace</div><button className="sidebar-signout" onClick={signOut}><LogOut size={17}/><span>Sign out</span></button></div>
            </aside>
            <main className="app-main">
                <header className="app-topbar">
                    <div className="topbar-title"><button className="mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={21}/></button><div><span className="topbar-eyebrow">LABORATORY OPERATIONS</span><h1>{currentTitle}</h1></div></div>
                    <div className="topbar-actions"><button className="topbar-action" onClick={() => setShowAlerts((open) => !open)} aria-expanded={showAlerts}><Bell size={17}/><span>Notifications</span>{visibleAlerts.length > 0 && <b className="notification-count">{visibleAlerts.length}</b>}</button></div>
                </header>
                {showAlerts && <div className="notification-panel" ref={notificationPanelRef}><div className="notification-panel-heading"><div><h2>Notifications</h2><p>{visibleAlerts.length ? `${visibleAlerts.length} active notifications` : "You are all caught up."}</p></div><div className="notification-panel-actions">{visibleAlerts.length > 0 && <button className="text-button" onClick={() => clearNavigationAlert(visibleAlerts)}>Clear all</button>}<button className="icon-close" aria-label="Close notifications" onClick={() => setShowAlerts(false)}><X size={18}/></button></div></div>{visibleAlerts.length ? visibleAlerts.map((item) => <article className={`notification-item ${item.level || ""}`} key={item.id} onClick={() => openNotification(item)} style={{ cursor: "pointer" }}><span className="notification-dot"/><div><b>{item.title}</b><p>{item.detail}</p></div></article>) : <div className="notification-empty"><Bell size={22}/><p>No new notifications</p></div>}</div>}
                <AnimatePresence mode="wait" initial={false}><motion.div key={location.pathname} className="route-content" initial={window.matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0 }} transition={{ duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.16 }}><Outlet/></motion.div></AnimatePresence>
            </main>
            {toast && <div className={`app-toast ${toast.level || ""}`} role="status" aria-live="polite" onClick={() => openNotification(toast)} style={{ cursor: "pointer" }}><Bell size={18}/><div><b>{toast.title}</b><p>{toast.detail}</p></div><button aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={17}/></button></div>}
        </motion.div>
    </MotionConfig>;
}
