import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, ArrowRight, Beaker, CircleAlert, ClipboardCheck, FlaskConical, PackageCheck, ShieldAlert, Sparkles } from "lucide-react";
import { CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar, LineChart, Line } from "recharts";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import { Badge } from "../components/ui";

const palette = ["#31c5d2", "#3985f6", "#54c99a", "#f3b84b", "#a78bfa", "#f17d86"];

export default function EnterpriseDashboard() {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [activity, setActivity] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [batches, setBatches] = useState([]);
    const [alerts, setAlerts] = useState({ expiredBatches: [], expiringBatches: [], lowStockAlerts: [] });
    const [selectedUnit, setSelectedUnit] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [categoryAnalytics, setCategoryAnalytics] = useState([]);
    const [monthlyUsage, setMonthlyUsage] = useState([]);
    const [stockTrend, setStockTrend] = useState([]);
    const [pendingDisposals, setPendingDisposals] = useState([]);
    const [lastUpdated, setLastUpdated] = useState(null);
    const loadDashboard = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const results = await Promise.allSettled([API.get("/dashboard"), API.get("/chemicals"), API.get("/alerts"), API.get("/batches")]);
            if (results[0].status === "rejected") throw results[0].reason;
            const dashboard = results[0].value.data;
            setStats(dashboard.stats || {}); setActivity(dashboard.activity || []);
            setCategoryAnalytics(dashboard.categoryAnalytics || []);
            setMonthlyUsage(dashboard.monthlyUsage || []);
            setStockTrend(dashboard.stockTrend || []);
            setPendingDisposals(dashboard.pendingDisposals || []);
            setLastUpdated(new Date());
            if (results[1].status === "fulfilled") {
                const chemicalRows = results[1].value.data.chemicals || [];
                setInventory(chemicalRows.map((chemical) => ({
                    _id: chemical._id,
                    chemicalName: chemical.chemicalName,
                    chemicalCode: chemical.chemicalCode,
                    unit: chemical.unit,
                    minimumStockLevel: chemical.minimumStockLevel || 0
                })));
            }
            if (results[2].status === "fulfilled") setAlerts(results[2].value.data.alerts || { expiredBatches: [], expiringBatches: [], lowStockAlerts: [] });
            if (results[3].status === "fulfilled") setBatches(results[3].value.data.batches || []);
        } catch (requestError) { setError(requestError.response?.data?.message || "Could not load dashboard. Check your connection and try again."); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { loadDashboard(); }, [loadDashboard]);
    useEffect(() => {
        loadDashboard();
        const timer = window.setInterval(loadDashboard, 30000);
        return () => window.clearInterval(timer);
    }, [loadDashboard]);

    const stock = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const validBatches = batches.filter((batch) => batch.isActive && new Date(batch.expiryDate) >= today && new Date(batch.purchaseDate) <= new Date());
        const byChemical = validBatches.reduce((result, batch) => {
            const id = batch.chemical?._id;
            if (!id) return result;
            result[id] ??= { quantity: 0, unit: batch.unit };
            result[id].quantity += Math.max(0, Number(batch.purchasedQuantity) - Number(batch.usedQuantity) - Number(batch.disposedQuantity));
            return result;
        }, {});
        const usableInventory = inventory.map((item) => ({ ...item, availableQuantity: byChemical[item._id]?.quantity || 0 }));
        const totals = usableInventory.reduce((result, item) => {
            const unit = item.unit || "units";
            result[unit] = (result[unit] || 0) + Number(item.availableQuantity || 0);
            return result;
        }, {});
        const units = Object.keys(totals).sort();
        const unit = selectedUnit && units.includes(selectedUnit) ? selectedUnit : units[0] || "";
        return {
            units,
            unit,
            available: units.map((key) => `${totals[key].toLocaleString()} ${key}`).join(" · ") || "0",
            top: usableInventory.filter((item) => item.unit === unit).sort((a, b) => b.availableQuantity - a.availableQuantity).slice(0, 6)
        };
    }, [inventory, batches, selectedUnit]);
    const monthlyUsageChart = useMemo(() => monthlyUsage.map((item) => ({
        month: item.month,
        quantity: (item.quantities || []).filter((row) => !stock.unit || row.unit === stock.unit).reduce((total, row) => total + Number(row.quantity || 0), 0)
    })), [monthlyUsage, stock.unit]);

    const stockTrendChart = useMemo(() => {
        let balance = 0;
        return stockTrend.filter((item) => item.unit === stock.unit).map((item) => {
            balance += Number(item.purchased || 0) - Number(item.used || 0) - Number(item.disposed || 0);
            return { ...item, balance };
        });
    }, [stockTrend, stock.unit]);

    const expiryCountdown = (date) => {
        const ms = new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
        const days = Math.ceil(ms / (24 * 60 * 60 * 1000));
        return days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`;
    };

    const expiryRows = [...alerts.expiredBatches.map((item) => ({ ...item, urgency: "Expired" })), ...alerts.expiringBatches.map((item) => ({ ...item, urgency: "Expiring soon" }))].slice(0, 5);
    const statItems = [
        ["Total chemicals", stats?.chemicals, FlaskConical, "blue"],
        ["Available stock", stock.available.toLocaleString(), PackageCheck, "teal"],
        ["Expiring soon", stats?.expiring, AlertTriangle, "amber"],
        ["Expired batches", stats?.expired, CircleAlert, "red"],
        ["Low stock", alerts.lowStockAlerts.length, CircleAlert, "red"],
        ["Pending requests", stats?.pending, ClipboardCheck, "violet"],
        ["Open safety records", stats?.safety, ShieldAlert, "amber"]
    ];
    const quickActions = user?.role === "admin"
        ? [{ title: "Manage chemicals", detail: "Stock and batches", path: "/chemicals", icon: FlaskConical }, { title: "Review disposal", detail: "Pending requests", path: "/disposals", icon: ClipboardCheck }, { title: "Manage users", detail: "Accounts and roles", path: "/users", icon: ShieldAlert }]
        : [{ title: "Record chemical use", detail: "Log usage and purpose", path: "/usage", icon: Beaker }, { title: "Request disposal", detail: "Submit a disposal request", path: "/disposals", icon: ClipboardCheck }, { title: "Safety records", detail: "Review lab safety", path: "/safety", icon: ShieldAlert }];

    return <div className="page dashboard-page">
        <section className="dashboard-welcome"><div><span className="welcome-eyebrow"><Sparkles size={14}/> LABORATORY OVERVIEW</span><h2>Good day, {user?.name?.split(" ")[0] || "Team"}</h2><p>Live inventory and safety status · Updated {lastUpdated ? lastUpdated.toLocaleTimeString() : "just now"}</p></div></section>
        {error && <div className="dashboard-error" role="alert"><CircleAlert size={18}/><span>{error}</span><button onClick={loadDashboard}>Try again</button></div>}
        <section className="dashboard-stat-grid" aria-label="Laboratory summary">{statItems.map(([label, value, Icon, color]) => <article className={`dashboard-stat-card ${color}`} key={label}><span className="dashboard-stat-icon"><Icon size={19}/></span><div><span>{label}</span><strong>{loading ? "—" : value ?? 0}</strong></div></article>)}</section>
        <section className="dashboard-section-heading"><div><h2>Inventory insights</h2><p>Current stock by chemical and category.</p></div><Link to="/chemicals">View inventory <ArrowRight size={15}/></Link></section>
        <section className="dashboard-charts">
            <article className="panel chart-panel"><div className="chart-title"><div><h3>Available stock</h3><p>Chemicals with the same unit: {stock.unit || "—"}</p></div><label className="chart-unit-select"><span>Unit</span><select value={stock.unit} onChange={(event) => setSelectedUnit(event.target.value)}>{stock.units.map((unit) => <option key={unit}>{unit}</option>)}</select></label></div>{loading ? <div className="chart-loading">Loading chart…</div> : stock.top.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={stock.top} margin={{ top: 10, right: 12, left: -18, bottom: 8 }}><CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="chemicalName" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false}/><Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--text)" }} formatter={(value) => [`${value} ${stock.unit}`, "Available"]}/><Bar dataKey="availableQuantity" name="Available" radius={[6, 6, 0, 0]}>{stock.top.map((item, index) => <Cell key={item.chemicalCode} fill={palette[index % palette.length]}/>)}</Bar></BarChart></ResponsiveContainer> : <div className="chart-empty">No inventory data for this unit.</div>}</article>
            <article className="panel chart-panel"><div className="chart-title"><div><h3>Stock distribution</h3><p>Available stock by chemical · {stock.unit || "—"}</p></div><Activity size={18}/></div>{loading ? <div className="chart-loading">Loading chart…</div> : stock.top.length ? <div className="donut-chart-wrap"><ResponsiveContainer width="58%" height={220}><PieChart><Pie data={stock.top} dataKey="availableQuantity" nameKey="chemicalName" innerRadius={56} outerRadius={82} paddingAngle={3}>{stock.top.map((item, index) => <Cell key={item.chemicalCode} fill={palette[index % palette.length]}/>)}</Pie><Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--text)" }} formatter={(value) => [`${value} ${stock.unit}`, "Available"]}/></PieChart></ResponsiveContainer><div className="chart-legend">{stock.top.slice(0, 5).map((item, index) => <span key={item.chemicalCode}><i style={{ background: palette[index % palette.length] }}/>{item.chemicalName}</span>)}</div></div> : <div className="chart-empty">No inventory data for this unit.</div>}</article>
        </section>
        <section className="dashboard-analytics-grid">
            <article className="panel chart-panel"><div className="chart-title"><div><h3>Chemical categories</h3><p>Active chemicals by category</p></div></div>{categoryAnalytics.length ? <div className="donut-chart-wrap"><ResponsiveContainer width="58%" height={220}><PieChart><Pie data={categoryAnalytics} dataKey="count" nameKey="category" innerRadius={52} outerRadius={82} paddingAngle={3}>{categoryAnalytics.map((item, index) => <Cell key={item.category} fill={palette[index % palette.length]}/>)}</Pie><Tooltip contentStyle={{ background:"var(--surface)", border:"1px solid var(--line)", borderRadius:10, color:"var(--text)" }}/></PieChart></ResponsiveContainer><div className="chart-legend">{categoryAnalytics.map((item,index)=><span key={item.category}><i style={{background:palette[index%palette.length]}}/>{item.category}: {item.count}</span>)}</div></div> : <div className="chart-empty">No category data.</div>}</article>
            <article className="panel chart-panel"><div className="chart-title"><div><h3>Monthly usage</h3><p>Recorded usage · {stock.unit || "—"}</p></div></div>{monthlyUsageChart.length ? <ResponsiveContainer width="100%" height={220}><BarChart data={monthlyUsageChart} margin={{top:10,right:10,left:-20,bottom:8}}><CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="month" tick={{fill:"var(--muted)",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"var(--muted)",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"var(--surface)",border:"1px solid var(--line)",borderRadius:10,color:"var(--text)"}} formatter={(value)=>[`${value} ${stock.unit || ""}`,"Used"]}/><Bar dataKey="quantity" fill="#3985f6" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer> : <div className="chart-empty">No usage data.</div>}</article>
            <article className="panel chart-panel"><div className="chart-title"><div><h3>Stock trend</h3><p>Monthly net movement · {stock.unit || "—"}</p></div></div>{stockTrendChart.length ? <ResponsiveContainer width="100%" height={220}><LineChart data={stockTrendChart} margin={{top:10,right:10,left:-20,bottom:8}}><CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="month" tick={{fill:"var(--muted)",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"var(--muted)",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"var(--surface)",border:"1px solid var(--line)",borderRadius:10,color:"var(--text)"}} formatter={(value)=>[`${value} ${stock.unit || ""}`,"Net stock"]}/><Line type="monotone" dataKey="balance" stroke="#54c99a" strokeWidth={2.5} dot={{r:3}}/></LineChart></ResponsiveContainer> : <div className="chart-empty">No stock trend data.</div>}</article>
        </section>
        <section className="dashboard-lower-grid">
            <article className="panel"><div className="section-heading"><div><h2>Expiry alerts</h2><p>Batches requiring attention</p></div><Link to="/alerts">View all <ArrowRight size={14}/></Link></div>{loading ? <p>Loading alerts…</p> : !expiryRows.length ? <div className="dashboard-empty"><PackageCheck size={23}/><b>No expiry concerns</b><span>No expired or soon-to-expire batches.</span></div> : <div className="dashboard-alert-list">{expiryRows.map((item) => <div className="dashboard-alert-row" key={item.alertKey}><span className="alert-mark"><AlertTriangle size={16}/></span><div><b>{item.chemical?.chemicalName || "Chemical"}</b><span>Batch {item.batchNumber} · {new Date(item.expiryDate).toLocaleDateString()} · {expiryCountdown(item.expiryDate)}</span></div><Badge value={item.urgency === "Expired" ? "Critical" : "Medium"}/></div>)}</div>}</article>
            <article className="panel"><div className="section-heading"><div><h2>Recent activity</h2><p>Latest recorded changes</p></div>{user?.role === "admin" && <Link to="/audit-logs">View logs <ArrowRight size={14}/></Link>}</div>{loading ? <p>Loading activity…</p> : !activity.length ? <div className="dashboard-empty"><Activity size={23}/><b>No recent activity</b><span>Team actions will appear here.</span></div> : <div className="activity-list">{activity.slice(0, 6).map((item) => <div className="activity-row" key={item._id}><span className="activity-avatar">{(item.performedBy?.name || "U").slice(0, 1).toUpperCase()}</span><div><b>{item.description}</b><span>{item.performedBy?.name || "Team member"} · {new Date(item.createdAt).toLocaleString()}</span></div><Badge value={item.action}/></div>)}</div>}</article>
            <article className="panel dashboard-pending-panel"><div className="section-heading"><div><h2>Pending disposal alerts</h2><p>Requests awaiting review</p></div><Link to="/disposals">Review disposals <ArrowRight size={14}/></Link></div>{!pendingDisposals.length ? <div className="dashboard-empty"><PackageCheck size={23}/><b>No pending disposals</b><span>There are no disposal requests awaiting review.</span></div> : <div className="dashboard-alert-list">{pendingDisposals.slice(0,5).map((item)=><div className="dashboard-alert-row" key={item._id}><span className="alert-mark"><ClipboardCheck size={16}/></span><div><b>{item.chemical?.chemicalName || "Chemical"}</b><span>Batch {item.batch?.batchNumber || "—"} · {item.requestedQuantity} {item.unit} · {new Date(item.createdAt).toLocaleDateString()}</span></div><Badge value="Pending"/></div>)}</div>}</article>
        </section>
        <section className="dashboard-quick-actions"><h2>Quick actions</h2><div className="quick-action-grid">{quickActions.map(({ title, detail, path, icon: Icon }) => <Link className="quick-action-card" to={path} key={title}><span><Icon size={19}/></span><div><b>{title}</b><small>{detail}</small></div><ArrowRight size={16}/></Link>)}</div></section>
    </div>;
}
