// click ripple for every button
document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("button, .quick-action-card");
    if (!el || el.disabled) return;
    const box = el.getBoundingClientRect();
    const size = Math.max(box.width, box.height);
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - box.left - size / 2}px;top:${e.clientY - box.top - size / 2}px`;
    el.appendChild(dot);
    setTimeout(() => dot.remove(), 600);
});

// cursor glow on cards
document.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".route-content .panel");
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - box.left}px`);
    card.style.setProperty("--my", `${e.clientY - box.top}px`);
});
