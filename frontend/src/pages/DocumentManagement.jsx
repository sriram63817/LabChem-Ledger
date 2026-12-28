import { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const DocumentManagement = () => {
    const { user } = useAuth();

    const canUpload = [
        "admin",
        "safety_officer"
    ].includes(user?.role);

    const isAdmin = user?.role === "admin";

    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [uploading, setUploading] = useState(false);

    const [form, setForm] = useState({
        documentName: "",
        documentType: "Safety Data Sheet",
        module: "General",
        moduleReference: "",
        document: null
    });

    const loadDocuments = async () => {
        try {
            const response = await API.get("/documents");
            setDocuments(response.data.documents || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load documents"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDocuments();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
            ...(name === "module" ? { moduleReference: "" } : {})
        }));
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/png"
        ];

        if (!allowedTypes.includes(file.type)) {
            setError("Only PDF, JPG and PNG files are allowed.");
            e.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("File size must not exceed 5 MB.");
            e.target.value = "";
            return;
        }

        setError("");

        setForm((prev) => ({
            ...prev,
            document: file
        }));
    };

    const handleUpload = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        if (!form.document) {
            setError("Please select a document.");
            return;
        }

        if (
            form.module !== "General" &&
            !form.moduleReference.trim()
        ) {
            setError("Please enter the related record ID.");
            return;
        }

        const formData = new FormData();

        formData.append("documentName", form.documentName);
        formData.append("documentType", form.documentType);
        formData.append("module", form.module);

        if (form.moduleReference.trim()) {
            formData.append(
                "moduleReference",
                form.moduleReference.trim()
            );
        }

        formData.append("document", form.document);

        setUploading(true);

        try {
            await API.post("/documents", formData);

            setMessage("Document uploaded successfully!");

            setForm({
                documentName: "",
                documentType: "Safety Data Sheet",
                module: "General",
                moduleReference: "",
                document: null
            });

            e.target.reset();

            await loadDocuments();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Document upload failed"
            );
        } finally {
            setUploading(false);
        }
    };

    const handleDownload = async (document) => {
        setError("");
        setMessage("");

        try {
            const response = await API.get(
                `/documents/${document._id}/download`,
                { responseType: "blob" }
            );

            const blob = new Blob([response.data], {
                type: document.mimeType
            });

            const url = window.URL.createObjectURL(blob);
            const link = window.document.createElement("a");

            link.href = url;
            link.download = document.originalName;
            window.document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);

        } catch (err) {
            setError("Unable to download document.");
        }
    };

    const handleDeactivate = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to deactivate this document?"
        );

        if (!confirmed) return;

        setMessage("");
        setError("");

        try {
            await API.patch(`/documents/${id}/deactivate`);

            setMessage("Document deactivated successfully!");

            await loadDocuments();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to deactivate document"
            );
        }
    };

    const inputStyle = {
        padding: "11px",
        borderRadius: "6px",
        border: "1px solid #475569",
        background: "var(--bg)",
        color: "var(--text)",
        width: "100%",
        boxSizing: "border-box"
    };

    if (loading) {
        return <h2>Loading Documents...</h2>;
    }

    return (
        <div style={{
            minHeight: "100vh",
            padding: "30px",
            background: "var(--bg)",
            color: "var(--text)"
        }}>

            <div className="page-heading">
                <div>
                    <h1>SDS Management</h1>
                    <p>Secure laboratory document and safety data sheet storage.</p>
                </div>
            </div>

            {message && (
                <p style={{ color: "#22c55e" }}>{message}</p>
            )}

            {error && (
                <p style={{ color: "#f87171" }}>{error}</p>
            )}

            {canUpload && (
                <div style={{
                    background: "var(--card)",
                    padding: "25px",
                    borderRadius: "12px",
                    marginTop: "25px"
                }}>

                    <h2>Upload New Document</h2>

                    <form onSubmit={handleUpload}>

                        <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "15px"
                        }}>

                            <input
                                style={inputStyle}
                                name="documentName"
                                placeholder="Document Name"
                                value={form.documentName}
                                onChange={handleChange}
                                required
                            />

                            <select
                                style={inputStyle}
                                name="documentType"
                                value={form.documentType}
                                onChange={handleChange}
                            >
                                <option value="Safety Data Sheet">
                                    Safety Data Sheet
                                </option>
                                <option value="Disposal Document">
                                    Disposal Document
                                </option>
                                <option value="Safety Report">
                                    Safety Report
                                </option>
                                <option value="Chemical Document">
                                    Chemical Document
                                </option>
                                <option value="Other">Other</option>
                            </select>

                            <select
                                style={inputStyle}
                                name="module"
                                value={form.module}
                                onChange={handleChange}
                            >
                                <option value="General">General</option>
                                <option value="Chemical">Chemical</option>
                                <option value="Disposal">Disposal</option>
                                <option value="Safety">Safety</option>
                            </select>

                            {form.module !== "General" && (
                                <input
                                    style={inputStyle}
                                    name="moduleReference"
                                    placeholder="Related Record MongoDB ID"
                                    value={form.moduleReference}
                                    onChange={handleChange}
                                    required
                                />
                            )}

                            <input
                                style={inputStyle}
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={handleFileChange}
                                required
                            />

                        </div>

                        <p style={{ color: "#94a3b8" }}>
                            Supported formats: PDF, JPG, PNG. Maximum size: 5 MB.
                        </p>

                        <button
                            type="submit"
                            disabled={uploading}
                        >
                            {uploading ? "Uploading..." : "Upload Document"}
                        </button>

                    </form>
                </div>
            )}

            <h2 style={{ marginTop: "35px" }}>
                Stored Documents
            </h2>

            {documents.length === 0 ? (
                <p>No documents available.</p>
            ) : (
                <div style={{ overflowX: "auto" }}>

                    <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        background: "var(--card)",
                        marginTop: "15px"
                    }}>

                        <thead>
                            <tr>
                                {[
                                    "Document Name",
                                    "Type",
                                    "Module",
                                    "File",
                                    "Size",
                                    "Uploaded By",
                                    "Date",
                                    "Actions"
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
                            {documents.map((doc) => (
                                <tr key={doc._id}>
                                    <td style={{ padding: "12px" }}>
                                        {doc.documentName}
                                    </td>

                                    <td>{doc.documentType}</td>
                                    <td>{doc.module}</td>
                                    <td>{doc.originalName}</td>

                                    <td>
                                        {(doc.fileSize / 1024).toFixed(1)} KB
                                    </td>

                                    <td>
                                        {doc.uploadedBy?.name || "-"}
                                    </td>

                                    <td>
                                        {new Date(
                                            doc.createdAt
                                        ).toLocaleDateString()}
                                    </td>

                                    <td>
                                        <button
                                            onClick={() => handleDownload(doc)}
                                        >
                                            Download
                                        </button>

                                        {isAdmin && (
                                            <button
                                                onClick={() =>
                                                    handleDeactivate(doc._id)
                                                }
                                                style={{ marginLeft: "8px" }}
                                            >
                                                Deactivate
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>

                    </table>
                </div>
            )}

        </div>
    );
};

export default DocumentManagement;
