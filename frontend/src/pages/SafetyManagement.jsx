import { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Badge, Stats } from "../components/ui";

const SafetyManagement = () => {
    const { user } = useAuth();

    const isSafetyOfficer = user?.role === "safety_officer";

    const [records, setRecords] = useState([]);
    const [chemicals, setChemicals] = useState([]);
    const [batches, setBatches] = useState([]);

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [chemQuery, setChemQuery] = useState("");
    const [chemOpen, setChemOpen] = useState(false);

    const initialForm = {
        recordType: "Inspection",
        title: "",
        description: "",
        chemical: "",
        batch: "",
        severity: "Low",
        location: "",
        findings: "",
        correctiveAction: ""
    };

    const [form, setForm] = useState(initialForm);

    const loadRecords = async () => {
        try {
            const response = await API.get("/safety");
            setRecords(response.data.safetyRecords || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load safety records"
            );
        } finally {
            setLoading(false);
        }
    };

    const loadChemicals = async () => {
        try {
            const response = await API.get("/chemicals");
            setChemicals(response.data.chemicals || []);
        } catch (err) {
            console.error("Chemical loading failed:", err);
        }
    };

    const loadBatches = async (chemicalId) => {
        try {
            const response = await API.get(
                `/batches?chemical=${chemicalId}`
            );

            setBatches(
                (response.data.batches || []).filter(
                    (batch) => batch.isActive !== false
                )
            );
        } catch (err) {
            console.error("Batch loading failed:", err);
            setBatches([]);
        }
    };

    useEffect(() => {
        loadRecords();
        loadChemicals();
    }, []);

    const handleChemicalChange = async (chemicalId) => {
        setForm((prev) => ({
            ...prev,
            chemical: chemicalId,
            batch: ""
        }));

        setBatches([]);

        if (chemicalId) {
            await loadBatches(chemicalId);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const resetForm = () => {
        setForm(initialForm);
        setChemQuery("");
        setEditingId(null);
        setBatches([]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        try {
            const payload = {
                ...form,
                chemical: form.chemical || null,
                batch: form.batch || null
            };

            if (editingId) {
                await API.put(`/safety/${editingId}`, payload);
                setMessage("Safety record updated successfully!");
            } else {
                await API.post("/safety", payload);
                setMessage("Safety record created successfully!");
            }

            resetForm();
            await loadRecords();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save safety record"
            );
        }
    };

    const handleEdit = async (record) => {
        setEditingId(record._id);

        const chemicalId = record.chemical?._id || "";
        setChemQuery(record.chemical?.chemicalName || "");

        setForm({
            recordType: record.recordType,
            title: record.title,
            description: record.description,
            chemical: chemicalId,
            batch: record.batch?._id || "",
            severity: record.severity,
            location: record.location || "",
            findings: record.findings || "",
            correctiveAction: record.correctiveAction || ""
        });

        if (chemicalId) {
            await loadBatches(chemicalId);
        } else {
            setBatches([]);
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const [filter, setFilter] = useState({ q: "", recordType: "", severity: "", status: "" });

    const shown = records.filter((r) =>
        `${r.title} ${r.location} ${r.chemical?.chemicalName || ""}`.toLowerCase().includes(filter.q.toLowerCase())
        && ["recordType", "severity", "status"].every((k) => !filter[k] || r[k] === filter[k]));

    if (loading) {
        return <h2>Loading Safety Records...</h2>;
    }

    return (
        <div className="page">
            <div className="page-heading">
                <div>
                    <h1>Safety Management</h1>
                    <p>Laboratory Safety Records and Compliance Tracking</p>
                </div>
            </div>

            {message && (
                <p style={{ color: "#22c55e" }}>{message}</p>
            )}

            {error && (
                <p style={{ color: "#f87171" }}>{error}</p>
            )}

            {isSafetyOfficer && (
                <div style={{
                    background: "var(--card)",
                    padding: "24px",
                    borderRadius: "12px",
                    marginTop: "25px"
                }}>

                    <h2>
                        {editingId ? "Update Safety Record" : "Create Safety Record"}
                    </h2>

                    <form onSubmit={handleSubmit}>

                        <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "15px"
                        }}>

                            <select
                                name="recordType"
                                value={form.recordType}
                                onChange={handleChange}
                                required
                            >
                                <option value="Inspection">Inspection</option>
                                <option value="Incident">Incident</option>
                                <option value="PPE Compliance">PPE Compliance</option>
                                <option value="Safety Training">Safety Training</option>
                            </select>

                            <select
                                name="severity"
                                value={form.severity}
                                onChange={handleChange}
                                required
                            >
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                                <option value="Critical">Critical</option>
                            </select>

                            <input
                                name="title"
                                placeholder="Record Title"
                                value={form.title}
                                onChange={handleChange}
                                required
                            />

                            <input
                                name="location"
                                placeholder="Laboratory Location"
                                value={form.location}
                                onChange={handleChange}
                            />

                            <div className="combo">
                                <input
                                    type="search"
                                    aria-label="Search chemical"
                                    placeholder="Search chemical (optional)"
                                    value={chemQuery}
                                    onFocus={() => setChemOpen(true)}
                                    onBlur={() => setChemOpen(false)}
                                    onChange={(e) => {
                                        setChemQuery(e.target.value);
                                        setChemOpen(true);
                                        if (form.chemical) handleChemicalChange("");
                                    }}
                                />
                                {chemOpen && (
                                    <ul>
                                        {chemicals
                                            .filter((c) => `${c.chemicalName} ${c.chemicalCode}`.toLowerCase().includes(chemQuery.trim().toLowerCase()))
                                            .map((c) => (
                                                <li key={c._id}>
                                                    <button
                                                        type="button"
                                                        onMouseDown={(e) => e.preventDefault()}
                                                        onClick={() => {
                                                            setChemQuery(c.chemicalName);
                                                            setChemOpen(false);
                                                            handleChemicalChange(c._id);
                                                        }}
                                                    >
                                                        {c.chemicalName} ({c.chemicalCode})
                                                    </button>
                                                </li>
                                            ))}
                                    </ul>
                                )}
                            </div>

                            <select
                                value={form.batch}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        batch: e.target.value
                                    }))
                                }
                                disabled={!form.chemical}
                            >
                                <option value="">Select Batch (Optional)</option>

                                {batches.map((batch) => (
                                    <option
                                        key={batch._id}
                                        value={batch._id}
                                    >
                                        {batch.batchNumber}
                                    </option>
                                ))}
                            </select>

                        </div>

                        <textarea
                            name="description"
                            placeholder="Detailed Description"
                            value={form.description}
                            onChange={handleChange}
                            required
                            rows="3"
                            style={{ width: "100%", marginTop: "15px" }}
                        />

                        <textarea
                            name="findings"
                            placeholder="Safety Findings"
                            value={form.findings}
                            onChange={handleChange}
                            rows="3"
                            style={{ width: "100%", marginTop: "15px" }}
                        />

                        <textarea
                            name="correctiveAction"
                            placeholder="Corrective Action"
                            value={form.correctiveAction}
                            onChange={handleChange}
                            rows="3"
                            style={{ width: "100%", marginTop: "15px" }}
                        />

                        <div style={{ marginTop: "15px" }}>
                            <button type="submit">
                                {editingId ? "Update Record" : "Create Record"}
                            </button>

                            {editingId && (
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    style={{ marginLeft: "10px" }}
                                >
                                    Cancel
                                </button>
                            )}
                        </div>

                    </form>
                </div>
            )}

            <h2>Safety records</h2>
            <Stats items={[["Records", records.length],
                ["Unresolved", records.filter((r) => r.status !== "Resolved").length],
                ["High or critical", records.filter((r) => ["High", "Critical"].includes(r.severity)).length],
                ["Resolved", records.filter((r) => r.status === "Resolved").length]]} />
            <div className="filters">
                <input placeholder="Search title, location or chemical" value={filter.q}
                    onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
                {[["recordType", "All types"], ["severity", "All severities"], ["status", "All statuses"]].map(([k, label]) => (
                    <select key={k} value={filter[k]} onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}>
                        <option value="">{label}</option>
                        {[...new Set(records.map((r) => r[k]))].map((v) => <option key={v}>{v}</option>)}
                    </select>
                ))}
            </div>

            {shown.length === 0 ? (
                <p>No safety records found.</p>
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        marginTop: "15px",
                        background: "var(--card)"
                    }}>
                        <thead>
                            <tr>
                                {[
                                    "Type",
                                    "Title",
                                    "Chemical",
                                    "Severity",
                                    "Status",
                                    "Reported By",
                                    "Date",
                                    ...(isSafetyOfficer ? ["Action"] : [])
                                ].map((heading) => (
                                    <th
                                        key={heading}
                                        style={{
                                            padding: "12px",
                                            textAlign: "left",
                                            borderBottom: "1px solid #475569"
                                        }}
                                    >
                                        {heading}
                                    </th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>
                            {shown.map((record) => (
                                <tr key={record._id}>
                                    <td>{record.recordType}</td>
                                    <td>{record.title}</td>
                                    <td>
                                        {record.chemical?.chemicalName || "-"}
                                    </td>
                                    <td><Badge value={record.severity} /></td>
                                    <td><Badge value={record.status} /></td>
                                    <td>
                                        {record.reportedBy?.name || "-"}
                                    </td>
                                    <td>
                                        {new Date(record.createdAt).toLocaleDateString()}
                                    </td>

                                    {isSafetyOfficer && (
                                        <td>
                                            <button
                                                onClick={() => handleEdit(record)}
                                            >
                                                Edit
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

        </div>
    );
};

export default SafetyManagement;
