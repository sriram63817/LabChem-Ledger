import { useEffect, useState } from "react";
import API from "../services/api";

const AlertsManagement = () => {
    const [alerts, setAlerts] = useState({
        expiredBatches: [],
        expiringBatches: [],
        lowStockAlerts: []
    });

    const [summary, setSummary] = useState({
        expiredCount: 0,
        expiringSoonCount: 0,
        lowStockCount: 0
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadAlerts = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await API.get("/alerts");

            setAlerts(response.data.alerts);
            setSummary(response.data.summary);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load alerts"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAlerts();
    }, []);

    const cardStyle = {
        background: "var(--card)",
        padding: "20px",
        borderRadius: "10px",
        minWidth: "180px",
        flex: "1"
    };

    const sectionStyle = {
        background: "var(--card)",
        padding: "20px",
        borderRadius: "10px",
        marginTop: "25px",
        overflowX: "auto"
    };

    const tableStyle = {
        width: "100%",
        borderCollapse: "collapse",
        marginTop: "15px"
    };

    const cellStyle = {
        padding: "12px",
        borderBottom: "1px solid #475569",
        textAlign: "left"
    };

    const getChemicalName = (batch) => {
        return batch.chemical?.chemicalName || "Unknown";
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-IN");
    };

    const getExpiryCountdown = (date) => {
        const expiryDate = new Date(date);
        const expiryDay = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const days = Math.round((expiryDay - today) / 86400000);

        if (days < 0) {
            const overdue = Math.abs(days);
            return `${overdue} day${overdue === 1 ? "" : "s"} overdue`;
        }
        if (days === 0) return "Expires today";
        return `${days} day${days === 1 ? "" : "s"} left`;
    };

    const expiryCellStyle = {
        ...cellStyle,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px"
    };

    const countdownStyle = (isExpired) => ({
        display: "inline-flex",
        padding: "4px 9px",
        borderRadius: "999px",
        background: isExpired ? "#fee2e2" : "#fef3c7",
        color: isExpired ? "#991b1b" : "#92400e",
        fontSize: "0.8rem",
        fontWeight: 700,
        whiteSpace: "nowrap"
    });

    return (
        <div className="page alerts-page">
            <div className="page-heading">
                <div>
                    <h1>Laboratory Alerts</h1>
                    <p>Monitor chemical expiry and stock levels.</p>
                </div>
            </div>

            {loading && <p>Loading alerts...</p>}

            {error && (
                <p style={{ color: "#f87171" }}>{error}</p>
            )}

            {!loading && !error && (
                <>
                    <div className="alert-summary-grid" style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "15px",
                        marginTop: "25px"
                    }}>
                        <div className="alert-summary-card expired" style={cardStyle}>
                            <h3>Expired Batches</h3>
                            <h1 style={{ color: "#ef4444" }}>
                                {summary.expiredCount}
                            </h1>
                        </div>

                        <div className="alert-summary-card expiring" style={cardStyle}>
                            <h3>Expiring Within 30 Days</h3>
                            <h1 style={{ color: "#f59e0b" }}>
                                {summary.expiringSoonCount}
                            </h1>
                        </div>

                        <div className="alert-summary-card low-stock" style={cardStyle}>
                            <h3>Low Stock Chemicals</h3>
                            <h1 style={{ color: "#f97316" }}>
                                {summary.lowStockCount}
                            </h1>
                        </div>
                    </div>

                    <div className="alert-section" style={sectionStyle}>
                        <h2>Expired Chemical Batches</h2>

                        {alerts.expiredBatches.length === 0 ? (
                            <p>No expired batches found.</p>
                        ) : (
                            <table style={tableStyle}>
                                <thead>
                                    <tr>
                                        <th style={cellStyle}>Chemical</th>
                                        <th style={cellStyle}>Batch Number</th>
                                        <th style={cellStyle}>Expiry Date</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {alerts.expiredBatches.map((batch) => (
                                        <tr key={batch._id}>
                                            <td style={cellStyle}>
                                                {getChemicalName(batch)}
                                            </td>
                                            <td style={cellStyle}>
                                                {batch.batchNumber}
                                            </td>
                                            <td style={cellStyle}>
                                                <div style={expiryCellStyle}>
                                                    <span>{formatDate(batch.expiryDate)}</span>
                                                    <span style={countdownStyle(true)}>{getExpiryCountdown(batch.expiryDate)}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    <div className="alert-section" style={sectionStyle}>
                        <h2>Expiring Within 30 Days</h2>

                        {alerts.expiringBatches.length === 0 ? (
                            <p>No upcoming expiry alerts.</p>
                        ) : (
                            <table style={tableStyle}>
                                <thead>
                                    <tr>
                                        <th style={cellStyle}>Chemical</th>
                                        <th style={cellStyle}>Batch Number</th>
                                        <th style={cellStyle}>Expiry Date</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {alerts.expiringBatches.map((batch) => (
                                        <tr key={batch._id}>
                                            <td style={cellStyle}>
                                                {getChemicalName(batch)}
                                            </td>
                                            <td style={cellStyle}>
                                                {batch.batchNumber}
                                            </td>
                                            <td style={cellStyle}>
                                                <div style={expiryCellStyle}>
                                                    <span>{formatDate(batch.expiryDate)}</span>
                                                    <span style={countdownStyle(false)}>{getExpiryCountdown(batch.expiryDate)}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    <div className="alert-section" style={sectionStyle}>
                        <h2>Low Stock Alerts</h2>

                        {alerts.lowStockAlerts.length === 0 ? (
                            <p>No low-stock chemicals found.</p>
                        ) : (
                            <table style={tableStyle}>
                                <thead>
                                    <tr>
                                        <th style={cellStyle}>Chemical</th>
                                        <th style={cellStyle}>Available Stock</th>
                                        <th style={cellStyle}>Minimum Stock</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {alerts.lowStockAlerts.map((item) => (
                                        <tr key={item.chemical._id}>
                                            <td style={cellStyle}>
                                                {item.chemical.chemicalName}
                                            </td>
                                            <td style={cellStyle}>
                                                {item.availableStock} {item.unit}
                                            </td>
                                            <td style={cellStyle}>
                                                {item.minimumStockLevel} {item.unit}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default AlertsManagement;
