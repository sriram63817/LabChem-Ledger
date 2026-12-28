const tones = {
    good: ["active", "resolved", "approved", "completed", "low", "activate", "create", "login"],
    warn: ["medium", "requested", "in progress", "update", "update_role"],
    bad: ["inactive", "open", "high", "critical", "rejected", "deactivate", "delete", "reject", "login_failed"]
};

export const Badge = ({ value }) => {
    const key = String(value).toLowerCase();
    const tone = Object.keys(tones).find((t) => tones[t].includes(key)) || "";
    return <span className={`badge ${tone}`}>{value}</span>;
};

export const Stats = ({ items }) => (
    <div className="stats">
        {items.map(([label, value]) => (
            <div className="stat" key={label}><strong>{value}</strong><span>{label}</span></div>
        ))}
    </div>
);
