import { useState } from "react";
import { BookOpenCheck, CircleHelp, FlaskConical, Send, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import API from "../services/api";

const guidance = [
    { title: "Manage chemical stock", text: "Add a chemical and its first batch together. Existing batches stay on the Chemical Management page.", icon: FlaskConical, to: "/chemicals", link: "Open chemicals" },
    { title: "Handle a safety event", text: "Safety Officers can record incidents, inspections, training, and corrective actions.", icon: ShieldAlert, to: "/safety", link: "Open safety records" },
    { title: "Find SDS documents", text: "Use SDS Management to upload, find, and download safety documents.", icon: BookOpenCheck, to: "/documents", link: "Open SDS documents" }
];

export default function Support() {
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [feedback, setFeedback] = useState("");
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    const sendRequest = async (event) => {
        event.preventDefault();
        setSending(true);
        setFeedback("");
        setError("");
        try {
            const response = await API.post("/support", { subject, message });
            setFeedback(response.data.message);
            setSubject("");
            setMessage("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Could not send your request.");
        } finally {
            setSending(false);
        }
    };

    return <div className="page">
        <div className="page-heading"><div><h1>Support</h1><p>Quick help for common laboratory tasks.</p></div></div>
        <div className="support-grid">{guidance.map(({ title, text, icon: Icon, to, link }) => <article className="panel support-card" key={title}><Icon size={22} aria-hidden="true"/><h2>{title}</h2><p>{text}</p><Link to={to}>{link} →</Link></article>)}</div>
        <section className="panel support-contact"><CircleHelp size={22}/><div><h2>Need more help?</h2><p>Send a private support request to your administrator.</p></div></section>
        <form className="panel support-form" onSubmit={sendRequest}>
            <h2>Contact support</h2>
            <p>Your account name and role are included automatically so the administrator can follow up.</p>
            {feedback && <p className="success-message" role="status">{feedback}</p>}
            {error && <p className="error-message" role="alert">{error}</p>}
            <label>Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={120} required placeholder="What do you need help with?"/></label>
            <label>Message<textarea value={message} onChange={(event) => setMessage(event.target.value)} minLength={10} maxLength={5000} rows={5} required placeholder="Describe the issue or question"/></label>
            <button type="submit" disabled={sending}><Send size={16}/>{sending ? "Sending…" : "Send support request"}</button>
        </form>
    </div>;
}
