import { useEffect, useState } from "react";
import API from "../services/api";
import { Badge, Stats } from "../components/ui";
import { Archive, Pencil, RotateCcw, Trash2 } from "lucide-react";

const initialForm = {
    chemicalName: "",
    chemicalCode: "",
    formula: "",
    casNumber: "",
    category: "Other",
    physicalState: "Solid",
    hazardClassification: "",
    storageRequirements: "",
    minimumStockLevel: 0,
    unit: "g",
    sdsReference: ""
};

const emptyBatch = { batchNumber: "", supplier: "", purchaseDate: "", expiryDate: "", purchasedQuantity: "", storageLocation: "" };

const ChemicalList = ({ showForm, setShowForm }) => {
    const [chemicals, setChemicals] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [editingId, setEditingId] = useState(null);
    const [batch, setBatch] = useState(emptyBatch);
    const [search, setSearch] = useState("");
    const [suggest, setSuggest] = useState(false);
    const [batches, setBatches] = useState([]);
    const [batchId, setBatchId] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState("");
    const [category, setCategory] = useState("");
    const [sortBy, setSortBy] = useState("name");
    const [selectedIds, setSelectedIds] = useState([]);
    const [page, setPage] = useState(1);
    const pageSize = 10;

    useEffect(() => {
        if (!showForm) {
            setEditingId(null);
            setForm(initialForm);
            setBatch(emptyBatch);
            setBatchId("");
            setBatches([]);
        }
    }, [showForm]);

    // Fetch Chemicals
    const fetchChemicals = async () => {
        try {
            setLoading(true);
            const response = await API.get("/chemicals", { params: { search, status: status === "true" ? "active" : status === "false" ? "inactive" : undefined, category: category || undefined } });
            setChemicals(response.data.chemicals || []);
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to load chemicals");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchChemicals();
        }, 300);

        return () => clearTimeout(timer);
    }, [search, status, category]);

    // Handle Input Changes
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((previous) => ({ ...previous, [name]: value }));
    };

    const pickBatch = (b) => {
        setBatchId(b?._id || "");
        setBatch(b ? {
            batchNumber: b.batchNumber, supplier: b.supplier,
            purchaseDate: b.purchaseDate.slice(0, 10), expiryDate: b.expiryDate.slice(0, 10),
            purchasedQuantity: b.purchasedQuantity, storageLocation: b.storageLocation
        } : emptyBatch);
    };

    // Add / Update Chemical
    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        try {
            const payload = {
                ...form,
                hazardClassification: form.hazardClassification.split(",").map((h) => h.trim()).filter(Boolean),
                minimumStockLevel: Number(form.minimumStockLevel)
            };

            if (editingId) {
                await API.put(`/chemicals/${editingId}`, payload);
                const data = { ...batch, purchasedQuantity: Number(batch.purchasedQuantity) };
                if (batchId) await API.put(`/batches/${batchId}`, data);
                else if (batch.batchNumber) await API.post("/batches", { ...data, chemical: editingId, unit: form.unit });
                setMessage("Chemical updated successfully!");
                pickBatch(null);
            } else {
                await API.post("/chemicals", { ...payload, batch: { ...batch, purchasedQuantity: Number(batch.purchasedQuantity) } });
                setMessage("Chemical and batch added successfully!");
                setBatch(emptyBatch);
            }

            setForm(initialForm);
            setEditingId(null);
            await fetchChemicals();
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to save chemical");
        }
    };

    // Edit Chemical
    const editChemical = async (chemical) => {
        setBatches([]);
        pickBatch(null);
        setForm({
            chemicalName: chemical.chemicalName || "",
            chemicalCode: chemical.chemicalCode || "",
            formula: chemical.formula || "",
            casNumber: chemical.casNumber || "",
            category: chemical.category || "Other",
            physicalState: chemical.physicalState || "Solid",
            hazardClassification: (chemical.hazardClassification || []).join(", "),
            storageRequirements: chemical.storageRequirements || "",
            minimumStockLevel: chemical.minimumStockLevel || 0,
            unit: chemical.unit || "g",
            sdsReference: chemical.sdsReference || ""
        });
        setEditingId(chemical._id);
        setMessage("");
        window.scrollTo({ top: 0, behavior: "smooth" });

        try {
            const res = await API.get("/batches", { params: { chemical: chemical._id, status: "active" } });
            const list = res.data.batches || [];
            setBatches(list);
            pickBatch(list[0]);
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to load batch details");
        }
    };

    // Deactivate Chemical
    const deactivateChemical = async (id) => {
        if (!window.confirm("Are you sure you want to deactivate this chemical?")) return;

        try {
            await API.patch(`/chemicals/${id}/deactivate`);
            setMessage("Chemical deactivated successfully!");
            await fetchChemicals();
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to deactivate chemical");
        }
    };

    const activateChemical = async (id) => {
        try {
            const res = await API.patch(`/chemicals/${id}/activate`);
            setMessage(res.data.message);
            await fetchChemicals();
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to activate chemical");
        }
    };

    const deleteChemical = async (chemical) => {
        if (!window.confirm(`Permanently delete ${chemical.chemicalName} and all linked batches, usage, disposal, safety, indication, and document records?`)) return;
        try {
            const response = await API.delete(`/chemicals/${chemical._id}`);
            setMessage(response.data.message);
            await fetchChemicals();
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to delete chemical");
        }
    };

    const filteredChemicals = chemicals;
    const sortedChemicals = [...filteredChemicals].sort((a, b) => {
        if (sortBy === "stock") return (b.minimumStockLevel || 0) - (a.minimumStockLevel || 0);
        if (sortBy === "category") return (a.category || "").localeCompare(b.category || "");
        return (a.chemicalName || "").localeCompare(b.chemicalName || "");
    });
    const totalPages = Math.max(1, Math.ceil(sortedChemicals.length / pageSize));
    const shown = sortedChemicals.slice((page - 1) * pageSize, page * pageSize);

    // Cancel Edit
    const cancelEdit = () => {
        setEditingId(null);
        setForm(initialForm);
        pickBatch(null);
        setMessage("");
    };

    const field = (label, name, props = {}) => (
        <label>{label}<input name={name} value={form[name]} onChange={handleChange} {...props} /></label>
    );
    const batchField = (label, name, props = {}) => (
        <label>{label}<input value={batch[name]} onChange={(e) => setBatch({ ...batch, [name]: e.target.value })} required={!editingId || Boolean(batchId || batch.batchNumber)} {...props} /></label>
    );
    const select = (label, name, options) => (
        <label>{label}<select name={name} value={form[name]} onChange={handleChange}>
            {options.map(([value, text]) => <option key={value} value={value}>{text || value}</option>)}
        </select></label>
    );
    const units = [["g", "Grams (g)"], ["kg", "Kilograms (kg)"], ["ml", "Millilitres (ml)"], ["L", "Litres (L)"]];

    const toggleSelected = (id) => {
        setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    };

    const toggleAllShown = () => {
        const shownIds = shown.map((chemical) => chemical._id);
        const allSelected = shownIds.length > 0 && shownIds.every((id) => selectedIds.includes(id));
        setSelectedIds((current) => allSelected
            ? current.filter((id) => !shownIds.includes(id))
            : [...new Set([...current, ...shownIds])]);
    };

    const deleteSelectedChemicals = async () => {
        if (!selectedIds.length) return;
        if (!window.confirm(`Permanently delete ${selectedIds.length} selected chemical(s) and all linked records?`)) return;
        let deletedCount = 0;
        const failed = [];
        for (const id of selectedIds) {
            try { await API.delete(`/chemicals/${id}`); deletedCount += 1; }
            catch (error) { const chemical = chemicals.find((item) => item._id === id); failed.push(chemical?.chemicalName || id); }
        }
        setSelectedIds([]);
        setMessage(deletedCount
            ? `${deletedCount} chemical(s) deleted successfully${failed.length ? `; failed: ${failed.join(", ")}` : ""}`
            : `Unable to delete selected chemicals${failed.length ? `: ${failed.join(", ")}` : ""}`);
        await fetchChemicals();
    };

    return (
        <div>
            {message && <p className="note">{message}</p>}

            {showForm && (
                <section className="panel">
                    <h2>{editingId ? "Edit Chemical" : "Add New Chemical"}</h2>
                    <form className="form-grid" onSubmit={handleSubmit}>
                        {field("Chemical Name", "chemicalName", { required: true })}
                        {field("Chemical Code", "chemicalCode", { required: true, disabled: Boolean(editingId) })}
                        {field("Chemical Formula", "formula")}
                        {field("CAS Number", "casNumber")}
                        {select("Category", "category", ["Acid", "Base", "Solvent", "Salt", "Oxidizer", "Other"].map((c) => [c]))}
                        {select("Physical State", "physicalState", [["Solid"], ["Liquid"], ["Gas"]])}
                        {field("Hazards", "hazardClassification", { placeholder: "Corrosive, Toxic, Flammable" })}
                        {field("Storage Requirements", "storageRequirements")}
                        {field("Minimum Stock Level", "minimumStockLevel", { type: "number", min: 0, step: "any" })}
                        {select("Unit", "unit", units)}
                        {field("SDS Reference", "sdsReference")}

                        <h2 className="form-section">Batch details</h2>
                        {editingId && batches.length > 1 && <label>Select batch<select value={batchId} onChange={(e) => pickBatch(batches.find((b) => b._id === e.target.value))}>
                            {batches.map((b) => <option key={b._id} value={b._id}>{b.batchNumber}</option>)}
                        </select></label>}
                        {batchField("Batch Number", "batchNumber", { disabled: Boolean(batchId) })}
                        {batchField("Supplier Name", "supplier")}
                        {batchField("Purchase Date", "purchaseDate", { type: "date" })}
                        {batchField("Expiry Date", "expiryDate", { type: "date", min: batch.purchaseDate })}
                        {batchField(`Purchased Quantity (${form.unit})`, "purchasedQuantity", { type: "number", min: "0.001", step: "any", disabled: Boolean(batchId) })}
                        {batchField("Storage Location", "storageLocation")}

                        <div className="form-actions">
                            <button type="submit">{editingId ? "Update Chemical" : "Add Chemical"}</button>
                            {editingId && <button type="button" className="secondary" onClick={cancelEdit}>Cancel Edit</button>}
                        </div>
                    </form>
                </section>
            )}

            <h2>Chemical Inventory</h2>
            <Stats items={[["Chemicals", chemicals.length], ["Active", chemicals.filter((c) => c.isActive).length],
                ["Inactive", chemicals.filter((c) => !c.isActive).length]]} />
            <div className="filters">
                <input type="search" placeholder="Search name, code or formula" value={search}
                    onFocus={() => setSuggest(true)} onBlur={() => setSuggest(false)}
                    onChange={(e) => { setSearch(e.target.value); setSuggest(true); setPage(1); }} />
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="">All statuses</option>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                </select>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">All categories</option>
                    {["Acid", "Base", "Solvent", "Salt", "Oxidizer", "Other"].map((c) => <option key={c}>{c}</option>)}
                </select>
                <select aria-label="Sort chemicals" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                    <option value="name">Sort: Name</option><option value="category">Sort: Category</option><option value="stock">Sort: Minimum stock</option>
                </select>
            </div>

            {suggest && search && chemicals.length > 0 && <div className="combo inventory-suggestions"><ul>
                    {chemicals.map((c) => <li key={c._id}><button type="button" onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { setSearch(c.chemicalName); setSuggest(false); }}>{c.chemicalName} ({c.chemicalCode})</button></li>)}
                </ul></div>}

            {loading ? (
                <p>Loading chemicals...</p>
            ) : (
                <div className="table-wrap"><table>
                    <thead>
                        <tr>
                            <th><input type="checkbox" aria-label="Select all chemicals on this page" checked={shown.length > 0 && shown.every((chemical) => selectedIds.includes(chemical._id))} onChange={toggleAllShown}/></th>
                            <th>Name</th><th>Code</th><th>Formula</th><th>Category</th><th>State</th>
                            <th>Hazards</th><th>Minimum Stock</th><th>Status</th><th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {shown.map((chemical) => (
                            <tr
                                key={chemical._id}
                                className={selectedIds.includes(chemical._id) ? "selected-row" : undefined}
                                onClick={(event) => {
                                    if (event.target.closest("input, button, a, select, textarea, label")) return;
                                    toggleSelected(chemical._id);
                                }}
                            >
                                <td><input type="checkbox" aria-label={`Select ${chemical.chemicalName}`} checked={selectedIds.includes(chemical._id)} onChange={() => toggleSelected(chemical._id)}/></td>
                                <td>{chemical.chemicalName}</td>
                                <td>{chemical.chemicalCode}</td>
                                <td>{chemical.formula}</td>
                                <td>{chemical.category}</td>
                                <td>{chemical.physicalState}</td>
                                <td>{chemical.hazardClassification?.join(", ")}</td>
                                <td>{chemical.minimumStockLevel} {chemical.unit}</td>
                                <td><Badge value={chemical.isActive ? "Active" : "Inactive"} /></td>
                                <td>
                                    <div className="chemical-actions">
                                        <button disabled={!chemical.isActive} onClick={() => editChemical(chemical)}><Pencil size={15} aria-hidden="true"/> Edit</button>
                                        <button className="secondary" onClick={() => chemical.isActive
                                            ? deactivateChemical(chemical._id)
                                            : activateChemical(chemical._id)}>
                                            {chemical.isActive ? <><Archive size={15} aria-hidden="true"/> Deactivate</> : <><RotateCcw size={15} aria-hidden="true"/> Activate</>}
                                        </button>
                                        <button type="button" className="danger" onClick={() => deleteChemical(chemical)}><Trash2 size={15} aria-hidden="true"/> Delete</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {shown.length === 0 && (
                            <tr><td colSpan="10">No chemicals found</td></tr>
                        )}
                    </tbody>
                </table></div>
            )}
            {!loading && <div className="pagination-bar"><span>Showing {shown.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, sortedChemicals.length)} of {sortedChemicals.length} chemicals</span><div><button className="secondary" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><b>Page {page} of {totalPages}</b><button className="secondary" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next</button></div></div>}

            <div className="bulk-actions-bar">
                <label className="bulk-select-label">
                    <input type="checkbox" checked={shown.length > 0 && shown.every((chemical) => selectedIds.includes(chemical._id))} onChange={toggleAllShown} />
                    Select page
                </label>
                {selectedIds.length > 0 && <span>{selectedIds.length} selected</span>}
                <button type="button" className="danger" disabled={!selectedIds.length} onClick={deleteSelectedChemicals}><Trash2 size={15}/> Delete selected</button>
            </div>
        </div>
    );
};

const ChemicalManagement = () => {
    const [showForm, setShowForm] = useState(false);

    return (
        <div className="page">
            <div className="page-heading">
                <div><h1>Chemicals</h1><p>Add chemicals and manage the inventory.</p></div>
                <button type="button" onClick={() => setShowForm((visible) => !visible)}>
                    {showForm ? "Close Form" : "Add Chemical"}
                </button>
            </div>
            <ChemicalList showForm={showForm} setShowForm={setShowForm} />
        </div>
    );
};
export default ChemicalManagement;