// Reusable UI pieces: avatars, chips, cards, toasts, modal.
export const CATEGORY_COLORS = {
  Music: "#17532F", Video: "#75914B", Tech: "#526358", Study: "#7F9880",
  Language: "#4E7A5A", Design: "#9DBE8C", Food: "#6B8F4E",
  Fitness: "#2E6B45", Photo: "#3D5245", Life: "#A8C3A0",
};
const AVATAR_SHADES = ["#17532F", "#2E6B45", "#526358", "#75914B", "#3D5245", "#4E7A5A", "#6B8F4E"];

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function initials(name = "?") {
  return name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";
}

function avatarShade(name = "") {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_SHADES[h % AVATAR_SHADES.length];
}

export function avatar(profile, size = "") {
  return `<span class="avatar ${size}" style="background:${avatarShade(profile.name)}" aria-hidden="true">${esc(initials(profile.name))}</span>`;
}

export function skillChip(s, want = false) {
  const color = CATEGORY_COLORS[s.category] || "#7F9880";
  const level = s.level ? ` · ${esc(s.level)}` : "";
  return `<span class="chip ${want ? "chip-want" : ""}" title="${esc(s.category)}${level}">
    <span class="dot" style="background:${color}"></span>${esc(s.skill)}</span>`;
}

export function matchBadge(match) {
  if (match == null) return "";
  return `<div class="match-badge ${match >= 70 ? "hot" : ""}" aria-label="${match} percent match">
    <strong>${match}%</strong><span>match</span></div>`;
}

export function profileCard(p) {
  return `
  <article class="profile-card">
    <div class="card-top">
      ${avatar(p)}
      <div>
        <h3>${esc(p.name)}</h3>
        <p class="card-headline">${esc(p.headline)}</p>
        <p class="card-meta">📍 ${esc(p.city)} · ★ ${Number(p.rating).toFixed(1)} · ${p.swapsDone} swaps</p>
      </div>
      ${matchBadge(p.match)}
    </div>
    <div class="skill-block"><small>Can teach</small>
      <div class="chip-row">${p.teach.map((s) => skillChip(s)).join("") || '<span class="chip">—</span>'}</div>
    </div>
    <div class="skill-block"><small>Wants to learn</small>
      <div class="chip-row">${p.learn.map((s) => skillChip(s, true)).join("") || '<span class="chip chip-want">Open to anything</span>'}</div>
    </div>
    <div class="card-actions">
      <button class="btn btn-ghost btn-sm" data-action="view" data-id="${esc(p.id)}">View profile</button>
      <button class="btn btn-primary btn-sm" data-action="swap" data-id="${esc(p.id)}">Request swap</button>
    </div>
  </article>`;
}

export function emptyState(title, text, actionHtml = "") {
  return `<div class="empty">
    <div class="empty-cube" aria-hidden="true">⇄</div>
    <h3>${esc(title)}</h3><p>${esc(text)}</p>${actionHtml}</div>`;
}

export function skeletons(n = 6) {
  return `<div class="card-grid" aria-label="Loading profiles">${'<div class="skeleton"></div>'.repeat(n)}</div>`;
}

export function toast(message, isError = false) {
  const root = document.getElementById("toast-root");
  const el = document.createElement("div");
  el.className = `toast${isError ? " error" : ""}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

let lastFocused = null;
export function openModal(html, label) {
  lastFocused = document.activeElement;
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="modal-backdrop" data-close>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(label)}">
        <button class="modal-close" data-close-btn aria-label="Close dialog">✕</button>
        ${html}
      </div>
    </div>`;
  const modal = root.querySelector(".modal");
  modal.querySelector("[data-close-btn]").focus();
  root.querySelector("[data-close]").addEventListener("mousedown", (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  modal.querySelector("[data-close-btn]").addEventListener("click", closeModal);
  document.addEventListener("keydown", onEsc);
  return modal;
}
function onEsc(e) { if (e.key === "Escape") closeModal(); }
export function closeModal() {
  document.getElementById("modal-root").innerHTML = "";
  document.removeEventListener("keydown", onEsc);
  lastFocused?.focus?.();
}

export const timeAgo = (iso) => {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
};
