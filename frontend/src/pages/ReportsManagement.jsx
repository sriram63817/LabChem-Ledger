import { useEffect, useState } from "react";
import API from "../services/api";

const ReportsManagement = () => {
    const [activeReport, setActiveReport] = useState("inventory");
    const [reportData, setReportData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const reportOptions = [
        { label: "Inventory Report", value: "inventory" },
        { label: "Usage Report", value: "usage" },
        { label: "Disposal Report", value: "disposals" },
        { label: "Safety Report", value: "safety" }
    ];

    const loadReport = async (report = activeReport) => {
        try {
            setLoading(true);
            setError("");

            const response = await API.get(`/reports/${report}`);

            let data = [];

            if (report === "inventory") {
                data = response.data.inventory;
            } else if (report === "usage") {
                data = response.data.usages;
            } else if (report === "disposals") {
                data = response.data.disposals;
            } else if (report === "safety") {
                data = response.data.records;
            }

            setReportData(data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load report"
            );
            setReportData([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadReport(activeReport);
    }, [activeReport]);

    const cellStyle = {
        padding: "12px",
        borderBottom: "1px solid #475569",
        textAlign: "left",
        whiteSpace: "nowrap"
    };

    const tableStyle = {
        width: "100%",
        borderCollapse: "collapse",
        marginTop: "20px"
    };

    const formatDate = (date) => {
        return date
            ? new Date(date).toLocaleDateString("en-IN")
            : "-";
    };

    const exportCsv = () => {
        if (!reportData.length) return;
        const headers = Object.keys(reportData[0]);
        const cell = (v) => `"${String(v && typeof v === "object" ? (v.name || v.chemicalName || v.batchNumber || JSON.stringify(v)) : v ?? "").replace(/"/g, '""')}"`;
        const csv = [headers.map(cell).join(","), ...reportData.map(row => headers.map(key => cell(row[key])).join(","))].join("\r\n");
        const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a"); a.href = url; a.download = `${activeReport}-report.csv`; a.click(); URL.revokeObjectURL(url);
    };
    const importCsv = async (event) => {
        const file = event.target.files?.[0]; if (!file) return;
        const text = await file.text();
        const rows = text.split(/\r?\n/).filter(Boolean);
        if (rows.length < 2) { setError("CSV must contain a header and at least one data row."); return; }
        setError(`CSV loaded for review (${rows.length - 1} data rows). Import is preview-only; use the Chemical & Batch Management forms to apply validated inventory changes.`);
        event.target.value = "";
    };

    const renderTable = () => {
        if (reportData.length === 0) {
            return <p>No report records available.</p>;
        }

        if (activeReport === "inventory") {
            return (
                <table style={tableStyle}>
                    <thead>
                        <tr>
                            {[
                                "Chemical",
                                "Code",
                                "Category",
                                "Purchased",
                                "Used",
                                "Disposed",
                                "Available",
                                "Minimum Stock"
                            ].map((heading) => (
                                <th key={heading} style={cellStyle}>
                                    {heading}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {reportData.map((item, index) => (
                            <tr key={index}>
                                <td style={cellStyle}>{item.chemicalName}</td>
                                <td style={cellStyle}>{item.chemicalCode}</td>
                                <td style={cellStyle}>{item.category}</td>
                                <td style={cellStyle}>{item.purchasedQuantity} {item.unit}</td>
                                <td style={cellStyle}>{item.usedQuantity} {item.unit}</td>
                                <td style={cellStyle}>{item.disposedQuantity} {item.unit}</td>
                                <td style={cellStyle}>{item.availableQuantity} {item.unit}</td>
                                <td style={cellStyle}>{item.minimumStockLevel} {item.unit}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        }

        if (activeReport === "usage") {
            return (
                <table style={tableStyle}>
                    <thead>
                        <tr>
                            <th style={cellStyle}>Chemical</th>
                            <th style={cellStyle}>Batch</th>
                            <th style={cellStyle}>Quantity</th>
                            <th style={cellStyle}>Purpose</th>
                            <th style={cellStyle}>Used By</th>
                            <th style={cellStyle}>Usage Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reportData.map((item) => (
                            <tr key={item._id}>
                                <td style={cellStyle}>{item.chemical?.chemicalName || "-"}</td>
                                <td style={cellStyle}>{item.batch?.batchNumber || "-"}</td>
                                <td style={cellStyle}>{item.quantity} {item.unit}</td>
                                <td style={cellStyle}>{item.purpose}</td>
                                <td style={cellStyle}>{item.usedBy?.name || "-"}</td>
                                <td style={cellStyle}>{formatDate(item.usageDate)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        }

        if (activeReport === "disposals") {
            return (
                <table style={tableStyle}>
                    <thead>
                        <tr>
                            <th style={cellStyle}>Chemical</th>
                            <th style={cellStyle}>Batch</th>
                            <th style={cellStyle}>Quantity</th>
                            <th style={cellStyle}>Reason</th>
                            <th style={cellStyle}>Status</th>
                            <th style={cellStyle}>Requested By</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reportData.map((item) => (
                            <tr key={item._id}>
                                <td style={cellStyle}>{item.chemical?.chemicalName || "-"}</td>
                                <td style={cellStyle}>{item.batch?.batchNumber || "-"}</td>
                                <td style={cellStyle}>{item.requestedQuantity} {item.unit}</td>
                                <td style={cellStyle}>{item.reason}</td>
                                <td style={cellStyle}>{item.status}</td>
                                <td style={cellStyle}>{item.requestedBy?.name || "-"}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        }

        if (activeReport === "safety") {
            return (
                <table style={tableStyle}>
                    <thead>
                        <tr>
                            <th style={cellStyle}>Type</th>
                            <th style={cellStyle}>Title</th>
                            <th style={cellStyle}>Severity</th>
                            <th style={cellStyle}>Status</th>
                            <th style={cellStyle}>Location</th>
                            <th style={cellStyle}>Reported By</th>
                            <th style={cellStyle}>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reportData.map((item) => (
                            <tr key={item._id}>
                                <td style={cellStyle}>{item.recordType}</td>
                                <td style={cellStyle}>{item.title}</td>
                                <td style={cellStyle}>{item.severity}</td>
                                <td style={cellStyle}>{item.status}</td>
                                <td style={cellStyle}>{item.location || "-"}</td>
                                <td style={cellStyle}>{item.reportedBy?.name || "-"}</td>
                                <td style={cellStyle}>{formatDate(item.createdAt)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        }

        return null;
    };

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--bg)",
            color: "var(--text)",
            padding: "30px"
        }}>
            <div className="page-heading">
                <div>
                    <h1>Laboratory Reports</h1>
                    <p>View and monitor laboratory management reports.</p>
                </div>
            </div>
            <div className="report-actions">
                <button onClick={exportCsv} disabled={!reportData.length}>Export current report CSV</button>
                <label className="file-button">Import CSV for review<input type="file" accept=".csv,text/csv" onChange={importCsv} hidden /></label>
            </div>

            <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                marginTop: "25px"
            }}>
                {reportOptions.map((option) => (
                    <button
                        key={option.value}
                        onClick={() => setActiveReport(option.value)}
                        style={{
                            padding: "12px 18px",
                            border: "none",
                            borderRadius: "7px",
                            cursor: "pointer",
                            color: "white",
                            background:
                                activeReport === option.value
                                    ? "var(--teal)"
                                    : "#334155"
                        }}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            <div style={{
                background: "var(--card)",
                padding: "20px",
                borderRadius: "10px",
                marginTop: "25px",
                overflowX: "auto"
            }}>
                <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px"
                }}>
                    <h2>
                        {reportOptions.find(
                            (item) => item.value === activeReport
                        )?.label}
                    </h2>
                </div>

                {loading && <p>Loading report...</p>}

                {error && (
                    <p style={{ color: "#f87171" }}>{error}</p>
                )}

                {!loading && !error && renderTable()}
            </div>
        </div>
    );
};

export default ReportsManagement;
