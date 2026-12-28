import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import { Badge, Stats } from "../components/ui";

const AuditLogs = () => {
    const [params] = useSearchParams();
    const [logs, setLogs] = useState([]);
    const [error, setError] = useState("");
    const [f, setF] = useState({ q: "", user: params.get("user") || "", action: "", from: "", to: "" });

    useEffect(() => {
        API.get("/audit-logs")
            .then((res) => setLogs(res.data.logs))
            .catch((err) => setError(err.response?.data?.message || "Unable to load audit logs"));
    }, []);

    const set = (key) => (e) => setF({ ...f, [key]: e.target.value });
    const unique = (key) => [...new Set(logs.map((l) => l[key]))].sort();
    const users = [...new Map(logs.filter((l) => l.performedBy)
        .map((l) => [l.performedBy._id, l.performedBy.name])).entries()];

    const shown = logs.filter((l) => {
        const day = new Date(l.createdAt).toLocaleDateString("en-CA");
        return (!f.user || l.performedBy?._id === f.user)
            && (!f.action || l.action === f.action)
            && (!f.from || day >= f.from)
            && (!f.to || day <= f.to)
            && `${l.description} ${l.performedBy?.name} ${l.performedBy?.email}`.toLowerCase().includes(f.q.toLowerCase());
    });

    const exportCsv = () => {
        // A leading apostrophe stops spreadsheet apps running cell text as a formula
        const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
        const rows = [["Date", "User", "Action", "Description", "IP"],
            ...shown.map((l) => [new Date(l.createdAt).toLocaleString(), l.performedBy?.name || "Deleted user",
                l.action, l.description, l.ipAddress])];
        const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "audit-logs.csv";
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="page">
            <div className="page-heading">
                <div>
                    <h1>Activity Logs</h1>
                    <p>Review administrative actions and laboratory system activity.</p>
                </div>
            </div>
            {error && <p className="note">{error}</p>}
            <Stats items={[["Shown", shown.length], ["Total loaded", logs.length],
                ["Failed logins", shown.filter((l) => l.action === "LOGIN_FAILED").length]]} />
            <div className="filters">
                <input placeholder="Search description or user" value={f.q} onChange={set("q")} />
                <select value={f.user} onChange={set("user")}>
                    <option value="">All users</option>
                    {users.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
                {["action"].map((key) => (
                    <select key={key} value={f[key]} onChange={set(key)}>
                        <option value="">All {key}s</option>
                        {unique(key).map((v) => <option key={v}>{v}</option>)}
                    </select>
                ))}
                <input type="date" aria-label="From date" value={f.from} onChange={set("from")} />
                <input type="date" aria-label="To date" value={f.to} onChange={set("to")} />
                <button onClick={exportCsv} disabled={!shown.length}>Export CSV</button>
            </div>
            <table>
                <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Description</th></tr></thead>
                <tbody>
                    {shown.map((l) => (
                        <tr key={l._id}>
                            <td>{new Date(l.createdAt).toLocaleString()}</td>
                            <td>{l.performedBy?.name || "Deleted user"}</td>
                            <td><Badge value={l.action} /></td>
                            
                            <td>{l.description}</td>
                        </tr>
                    ))}
                    {!shown.length && <tr><td colSpan="4">No matching activity</td></tr>}
                </tbody>
            </table>
        </div>
    );
};

export default AuditLogs;
