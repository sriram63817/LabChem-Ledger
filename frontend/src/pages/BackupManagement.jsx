import { useState } from "react";
import { Download, FileArchive, ShieldCheck, Settings2 } from "lucide-react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function BackupManagement() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const exportBackup = async () => {
        setLoading(true);
        setError("");
        setMessage("");
        try {
            const requests = await Promise.all([
                API.get("/chemicals"), API.get("/batches"), API.get("/disposals"),
                API.get("/safety"), API.get("/usages"), API.get("/documents"),
                ...(isAdmin ? [API.get("/users"), API.get("/audit-logs")] : []),
                ...(isAdmin ? [API.get("/reports/inventory"), API.get("/reports/usage"), API.get("/reports/disposals"), API.get("/reports/safety")] : [])
            ]);
            const data = {
                exportedAt: new Date().toISOString(),
                notice: "JSON data export for backup only. Securely store this file and do not edit and re-import it.",
                chemicals: requests[0].data.chemicals || [],
                batches: requests[1].data.batches || [],
                disposals: requests[2].data.disposals || [],
                safetyRecords: requests[3].data.safetyRecords || [],
                usages: requests[4].data.usages || [],
                documents: requests[5].data.documents || []
            };
            if (isAdmin) {
                data.users = requests[6].data.users || [];
                data.auditLogs = requests[7].data.logs || requests[7].data.auditLogs || [];
                data.reports = { inventory: requests[8].data.inventory || [], usage: requests[9].data.usages || [], disposals: requests[10].data.disposals || [], safety: requests[11].data.records || [] };
            }
            const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = `labchem-ledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
            link.click();
            URL.revokeObjectURL(url);
            setMessage("Backup exported successfully. Store the file in an approved secure location.");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Could not export all records. Try again when the server is available.");
        } finally {
            setLoading(false);
        }
    };

    const exportDatabaseBackup = async () => {
        setLoading(true); setError(""); setMessage("");
        try {
            const response = await API.get("/reports/backup", { responseType: "blob" });
            const url = URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = url;
            link.download = `labchem-mongodb-backup-${new Date().toISOString().slice(0, 10)}.archive`;
            link.click();
            URL.revokeObjectURL(url);
            setMessage("MongoDB archive downloaded. Store it securely and test restores using your approved MongoDB procedure.");
        } catch {
            setError("Full database archive failed. Confirm mongodump is installed on the backend server.");
        } finally { setLoading(false); }
    };

    const importBackup = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            const data = JSON.parse(await file.text());
            const summary = Object.fromEntries(["chemicals", "batches", "usages", "disposals", "safetyRecords", "documents"].map((key) => [key, Array.isArray(data[key]) ? data[key].length : 0]));
            setMessage(`Backup file is valid. Records: ${Object.entries(summary).map(([key, count]) => `${key} ${count}`).join(", ")}. This app does not import/restore backups automatically; restore must be performed by an administrator using an approved database procedure.`);
            setError("");
        } catch { setError("This file is not valid LabChem Ledger JSON."); }
        finally { event.target.value = ""; }
    };

    return <div className="page">
        <div className="page-heading"><div><h1>Backups</h1><p>Export a read-only JSON copy of your records.</p></div></div>
        <section className="panel backup-card"><div className="backup-icon"><FileArchive size={26}/></div><div><h2>Download data backup</h2><p>Exports chemicals, batches, usage, disposal, safety, and document metadata currently available to your account.</p><p className="backup-notice"><ShieldCheck size={16}/> Document contents and user credentials are not included. Keep the downloaded file secure.</p>{message && <p className="success-message" role="status">{message}</p>}{error && <p className="error-message" role="alert">{error}</p>}<button onClick={exportBackup} disabled={loading}><Download size={16}/>{loading ? "Preparing backup…" : "Download backup"}</button></div></section>
        {isAdmin && <section className="panel backup-card"><div className="backup-icon"><Settings2 size={26}/></div><div><h2>Review a backup file</h2><p>Check that an exported file is readable and view its record counts. This does not restore or change database contents.</p><label className="file-button backup-file-label">Choose backup JSON<input type="file" accept="application/json,.json" onChange={importBackup} hidden/></label></div></section>}
        {isAdmin && <section className="panel backup-card"><div className="backup-icon"><FileArchive size={26}/></div><div><h2>Full MongoDB backup</h2><p>Download an encrypted-connection database archive, including collections and records. MongoDB Database Tools must be installed on the server.</p><button onClick={exportDatabaseBackup} disabled={loading}><Download size={16}/>Download database archive</button></div></section>}
        <p className="subtle">This page creates a browser download only; it does not change or restore database data.</p>
    </div>;
}
