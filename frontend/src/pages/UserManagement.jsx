import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Badge, Stats } from "../components/ui";

const empty = { name: "", email: "", password: "", role: "lab_staff" };
export default function UserManagement() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const load = async () => { try { const r = await API.get("/users"); setUsers(r.data.users || []); } catch(e) { setMessage(e.response?.data?.message || "Unable to load users"); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);
  const submit = async (e) => { e.preventDefault(); setMessage(""); try {
    if (editing) { const payload = { name: form.name, role: form.role }; if (form.password) payload.password = form.password; await API.patch(`/users/${editing}/profile`, payload); setMessage("User details updated successfully"); }
    else { await API.post("/users", form); setMessage("User created successfully"); }
    setForm(empty); setEditing(null); await load();
  } catch(err) { setMessage(err.response?.data?.message || "Unable to save user"); } };
  const startEdit = (u) => { setEditing(u._id); setForm({ name: u.name, email: u.email, password: "", role: u.role }); window.scrollTo({top:0,behavior:"smooth"}); };
  const action = async (u, kind) => { if (!window.confirm(`${kind} ${u.name}?`)) return; try { const r = await API.patch(`/users/${u._id}/${kind.toLowerCase()}`); setMessage(r.data.message); await load(); } catch(e) { setMessage(e.response?.data?.message || "Action failed"); } };
  const remove = async (u) => { if (!window.confirm(`Delete ${u.name}? This cannot be undone.`)) return; try { const r = await API.delete(`/users/${u._id}`); setMessage(r.data.message); if (editing === u._id) { setEditing(null); setForm(empty); } await load(); } catch(e) { setMessage(e.response?.data?.message || "Unable to delete user"); } };
  const shown = useMemo(() => users.filter(u => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(query.toLowerCase()) && (!status || String(u.isActive)===status)), [users,query,status]);
  if (loading) return <div className="page">Loading users…</div>;
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">ADMINISTRATION</span><h1>User Management</h1><p>Create accounts and manage names, passwords and roles.</p></div></div>
    {message && <p className="note">{message}</p>}
    <Stats items={[["Total users",users.length],["Active",users.filter(x=>x.isActive).length],["Inactive",users.filter(x=>!x.isActive).length]]}/>
    <section className="panel"><h2>{editing ? "Edit user" : "Create user"}</h2><form className="form-grid" onSubmit={submit}>
      <label>Full name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></label>
      <label>{editing ? "Email (cannot be changed)" : "Email"}<input type="email" value={form.email} disabled={!!editing} onChange={e=>setForm({...form,email:e.target.value})} required /></label>
      <label>{editing ? "New password (leave blank to keep current)" : "Temporary password"}<input type="password" minLength={editing?8:8} autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required={!editing} /></label>
      <label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="lab_staff">Lab Staff</option><option value="safety_officer">Safety Officer</option><option value="admin">Admin</option></select></label>
      <div className="form-actions"><button type="submit">{editing ? "Save changes" : "Create user"}</button>{editing && <button type="button" className="secondary" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel</button>}</div>
    </form></section>
    <section className="panel"><div className="section-heading"><h2>Registered users</h2><span>{shown.length} results</span></div><div className="filters"><input placeholder="Search name, email or role…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select></div>
    <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead><tbody>{shown.map(u=><tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.role.replaceAll("_"," ")}</td><td><Badge value={u.isActive?"Active":"Inactive"}/></td><td>{u.lastLogin?new Date(u.lastLogin).toLocaleString():"Never"}</td><td className="actions"><button className="secondary" onClick={()=>startEdit(u)}>Edit</button>{(u.role!=="admin"||!u.isActive)&&<button className="secondary" onClick={()=>action(u,u.isActive?"deactivate":"activate")}>{u.isActive?"Deactivate":"Activate"}</button>}{u._id!==me?.id&&<button className="danger" onClick={()=>remove(u)}>Delete</button>}</td></tr>)}{!shown.length&&<tr><td colSpan="6">No matching users.</td></tr>}</tbody></table></div></section>
  </div>;
}
