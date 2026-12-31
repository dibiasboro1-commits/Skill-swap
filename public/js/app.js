// SkillSwap SPA — hash router + views. No framework, no build step.
import { api } from "./api.js";
import {
  esc, avatar, skillChip, matchBadge, profileCard, emptyState,
  skeletons, toast, openModal, closeModal, timeAgo, CATEGORY_COLORS, initials,
} from "./components.js";

const main = document.getElementById("main");
const state = { me: null, stats: null };

/* ---------------- shared ---------------- */
async function loadMe() {
  try {
    const { profile } = await api.me();
    state.me = profile;
    document.getElementById("me-name").textContent = profile.name;
    const av = document.getElementById("me-avatar");
    av.textContent = initials(profile.name);
  } catch { /* header falls back to defaults */ }
}

async function refreshBadge() {
  try {
    const { requests } = await api.requests("inbox");
    const pending = requests.filter((r) => r.status === "pending").length;
    const badge = document.getElementById("nav-request-badge");
    badge.textContent = pending;
    badge.hidden = pending === 0;
  } catch { /* non-critical */ }
}

function setActiveNav(name) {
  document.querySelectorAll("[data-nav]").forEach((a) =>
    a.classList.toggle("active", a.dataset.nav === name));
}

function bindCardActions(scope = main) {
  scope.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const { action, id } = btn.dataset;
      if (action === "view") showProfile(id);
      if (action === "swap") showProfile(id, { focusSwap: true });
    });
  });
}

/* ---------------- profile modal + swap request ---------------- */
async function showProfile(id, { focusSwap = false } = {}) {
  let profile;
  try {
    ({ profile } = await api.profile(id));
  } catch (e) { return toast(e.message, true); }
  const me = state.me;
  const offerOptions = (me?.teach || []).map((s) => s.skill);
  const wantOptions = profile.teach.map((s) => s.skill);

  const modal = openModal(`
    <div class="card-top">
      ${avatar(profile, "avatar-lg")}
      <div>
        <h2>${esc(profile.name)} ${profile.isMe ? '<span class="chip">You</span>' : ""}</h2>
        <p class="card-headline">${esc(profile.headline)}</p>
        <p class="card-meta">📍 ${esc(profile.city)} · ${esc(profile.mode || "Online")} ·
          ★ ${Number(profile.rating).toFixed(1)} · ${profile.swapsDone} swaps done</p>
        <p class="card-meta">Speaks: ${esc((profile.languages || []).join(", ") || "—")}</p>
      </div>
      ${matchBadge(profile.match)}
    </div>
    <p style="margin:1rem 0">${esc(profile.bio || "")}</p>
    <div class="skill-block"><small>Can teach</small>
      <div class="chip-row">${profile.teach.map((s) => skillChip(s)).join("")}</div></div>
    <div class="skill-block" style="margin-top:.8rem"><small>Wants to learn</small>
      <div class="chip-row">${profile.learn.map((s) => skillChip(s, true)).join("")}</div></div>
    ${profile.isMe ? "" : `
    <hr class="divider" />
    <h3 style="margin:.2rem 0 .8rem">Propose a swap</h3>
    <form id="swap-form" class="form-grid">
      <div class="field">
        <label for="offer-skill">I'll teach</label>
        <select class="input" id="offer-skill" required>
          ${offerOptions.map((s) => `<option>${esc(s)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="want-skill">I want to learn</label>
        <select class="input" id="want-skill" required>
          ${wantOptions.map((s) => `<option>${esc(s)}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label for="swap-message">Message</label>
        <textarea class="input" id="swap-message" maxlength="800"
          placeholder="Hi ${esc(profile.name.split(" ")[0])}! I'd love to swap…">${esc(
            `Hi ${profile.name.split(" ")[0]}! I saw your profile on SkillSwap and I'd love to trade skills.`)}</textarea>
      </div>
      <div class="full">
        <button class="btn btn-primary" type="submit">Send swap request</button>
      </div>
    </form>`}
  `, `${profile.name} profile`);

  const form = modal.querySelector("#swap-form");
  if (form) {
    if (focusSwap) modal.querySelector("#offer-skill")?.focus();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "Sending…";
      try {
        await api.createRequest({
          toProfileId: profile.id,
          offerSkill: modal.querySelector("#offer-skill").value,
          wantSkill: modal.querySelector("#want-skill").value,
          message: modal.querySelector("#swap-message").value,
        });
        closeModal();
        toast(`Swap request sent to ${profile.name} ⇄`);
        refreshBadge();
      } catch (err) {
        toast(err.message, true);
        btn.disabled = false; btn.textContent = "Send swap request";
      }
    });
  }
}

/* ---------------- home ---------------- */
async function viewHome() {
  setActiveNav("home");
  main.innerHTML = `
    <section class="hero">
      <div class="hero-grid">
        <div>
          <span class="section-label">Skill exchange · zero money</span>
          <h1>Trade what you know.<br/>Learn what you <span class="hl">don't.</span></h1>
          <p class="lede">SkillSwap matches you with people who teach what you want to learn —
            and want to learn what you teach. Guitar for editing. Coding for cooking.
            Everyone is a teacher here.</p>
          <div class="hero-ctas">
            <a class="btn btn-primary" href="#/explore">Find my swap ⇄</a>
            <a class="btn btn-ghost" href="#/profile">List my skills</a>
          </div>
          <div class="hero-stats" id="hero-stats" aria-label="Community stats"></div>
        </div>
        <div class="cube-board" aria-hidden="true">
          <div class="cube cube-lime"><span>guitar</span><small>⇄ video editing</small></div>
          <div class="cube cube-sage"><span>coding</span><small>⇄ cooking</small></div>
          <div class="cube cube-forest"><span>english</span><small>⇄ design</small></div>
          <div class="cube cube-mid"><span>maths</span><small>⇄ photography</small></div>
          <div class="cube cube-pale"><span>dance</span><small>⇄ storytelling</small></div>
          <div class="cube cube-moss"><span>fitness</span><small>⇄ piano</small></div>
        </div>
      </div>
    </section>

    <section aria-labelledby="how-title">
      <span class="section-label">How it works</span>
      <h2 id="how-title" style="font-size:2rem;letter-spacing:-.025em;margin:.6rem 0 0">Four steps. No wallet needed.</h2>
      <div class="steps">
        <div class="step"><div class="step-num">01</div><h3>List your skills</h3>
          <p>Tell us what you can teach and what you're hungry to learn.</p></div>
        <div class="step"><div class="step-num">02</div><h3>Get matched</h3>
          <p>We score every profile against yours — the best two-way trades rise to the top.</p></div>
        <div class="step"><div class="step-num">03</div><h3>Send a request</h3>
          <p>Propose the swap: “I'll teach X, you teach me Y.” They accept, you both win.</p></div>
        <div class="step"><div class="step-num">04</div><h3>Learn together</h3>
          <p>Chat, schedule sessions online or in person, and level up — free, forever.</p></div>
      </div>
    </section>

    <section aria-labelledby="top-title">
      <span class="section-label">Top matches for you</span>
      <h2 id="top-title" style="font-size:2rem;letter-spacing:-.025em;margin:.6rem 0 1.2rem">
        People who want what you teach</h2>
      <div id="home-top">${skeletons(3)}</div>
      <p style="margin-top:1.2rem"><a class="btn btn-ghost" href="#/explore">Explore everyone →</a></p>
    </section>

    <section class="dark-band">
      <div>
        <h2>Your skills are currency here.</h2>
        <p>One hour of what you know can buy one hour of what you don't. That's the whole economy.</p>
      </div>
      <a class="btn btn-lime" href="#/explore">Start swapping</a>
    </section>`;

  try {
    const [stats, { profiles }] = await Promise.all([
      api.stats(), api.profiles({ sort: "match" }),
    ]);
    state.stats = stats;
    document.getElementById("hero-stats").innerHTML = `
      <div><strong>${stats.profiles}</strong><span>people swapping</span></div>
      <div><strong>${stats.skills}</strong><span>skills listed</span></div>
      <div><strong>${stats.cities}</strong><span>cities</span></div>
      <div><strong>${stats.swaps}</strong><span>swaps done</span></div>`;
    document.getElementById("home-top").innerHTML =
      `<div class="card-grid">${profiles.slice(0, 3).map(profileCard).join("")}</div>`;
    bindCardActions();
  } catch (e) {
    document.getElementById("home-top").innerHTML =
      emptyState("Couldn't load matches", e.message);
  }
}

/* ---------------- explore ---------------- */
async function viewExplore() {
  setActiveNav("explore");
  const filters = { search: "", city: "", category: "", sort: "match" };
  main.innerHTML = `
    <div class="page-head">
      <span class="section-label">Explore</span>
      <h1>Find your swap partner</h1>
      <p>Search by skill, filter by city or category. Match % is two-way:
         they teach what you want, you teach what they want.</p>
    </div>
    <form class="filters" id="filters" aria-label="Search and filters">
      <div class="filters-row">
        <div class="field">
          <label for="f-search">Search</label>
          <input class="input" id="f-search" type="search" placeholder="Try “guitar”, “editing”, “Delhi”…" autocomplete="off" />
        </div>
        <div class="field">
          <label for="f-city">City</label>
          <select class="input" id="f-city"><option value="">All cities</option></select>
        </div>
        <div class="field">
          <label for="f-sort">Sort by</label>
          <select class="input" id="f-sort">
            <option value="match">Best match</option>
            <option value="rating">Top rated</option>
            <option value="swaps">Most swaps</option>
          </select>
        </div>
      </div>
      <div class="category-row" id="f-categories" role="group" aria-label="Category filter"></div>
    </form>
    <p class="result-meta" id="result-meta" role="status"></p>
    <div id="results">${skeletons(6)}</div>`;

  const resultsEl = document.getElementById("results");
  const metaEl = document.getElementById("result-meta");

  async function load() {
    resultsEl.innerHTML = skeletons(6);
    try {
      const { profiles, count } = await api.profiles(filters);
      metaEl.textContent = count
        ? `${count} ${count === 1 ? "person" : "people"} found`
        : "";
      resultsEl.innerHTML = count
        ? `<div class="card-grid">${profiles.map(profileCard).join("")}</div>`
        : emptyState("No matches yet",
            "Try a different skill or clear the filters — new people join every day.",
            `<p style="margin-top:1rem"><button class="btn btn-primary btn-sm" id="clear-filters">Clear filters</button></p>`);
      bindCardActions(resultsEl);
      document.getElementById("clear-filters")?.addEventListener("click", () => {
        Object.assign(filters, { search: "", city: "", category: "" });
        document.getElementById("f-search").value = "";
        document.getElementById("f-city").value = "";
        renderCategories();
        load();
      });
    } catch (e) {
      resultsEl.innerHTML = emptyState("Something went wrong", e.message);
    }
  }

  function renderCategories() {
    const cats = Object.keys(CATEGORY_COLORS);
    document.getElementById("f-categories").innerHTML =
      `<button type="button" class="chip ${!filters.category ? "active" : ""}" data-cat="">All</button>` +
      cats.map((c) => `
        <button type="button" class="chip ${filters.category === c ? "active" : ""}" data-cat="${c}"
          aria-pressed="${filters.category === c}">
          <span class="dot" style="background:${CATEGORY_COLORS[c]}"></span>${c}</button>`).join("");
    document.querySelectorAll("#f-categories [data-cat]").forEach((b) =>
      b.addEventListener("click", () => {
        filters.category = b.dataset.cat;
        renderCategories();
        load();
      }));
  }

  let debounce;
  document.getElementById("f-search").addEventListener("input", (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { filters.search = e.target.value.trim(); load(); }, 280);
  });
  document.getElementById("f-city").addEventListener("change", (e) => {
    filters.city = e.target.value; load();
  });
  document.getElementById("f-sort").addEventListener("change", (e) => {
    filters.sort = e.target.value; load();
  });
  document.getElementById("filters").addEventListener("submit", (e) => e.preventDefault());

  try {
    const stats = state.stats || await api.stats();
    state.stats = stats;
    document.getElementById("f-city").innerHTML =
      `<option value="">All cities</option>` +
      stats.cityList.map((c) => `<option>${esc(c)}</option>`).join("");
  } catch { /* city filter stays empty */ }
  renderCategories();
  load();
}

/* ---------------- requests ---------------- */
async function viewRequests() {
  setActiveNav("requests");
  let box = "inbox";
  main.innerHTML = `
    <div class="page-head">
      <span class="section-label">Requests</span>
      <h1>Swap requests</h1>
      <p>Accept a request and messaging opens instantly. Declining is fine too — no hard feelings, it's a swap, not a sale.</p>
    </div>
    <div class="tabs" role="tablist" aria-label="Request box">
      <button role="tab" data-box="inbox" class="active" aria-selected="true">Inbox</button>
      <button role="tab" data-box="sent" aria-selected="false">Sent</button>
    </div>
    <div id="request-list">${skeletons(2)}</div>`;

  const listEl = document.getElementById("request-list");

  function requestCard(r) {
    const other = r.direction === "inbox" ? r.from : r.to;
    if (!other) return "";
    const teachLine = r.direction === "inbox"
      ? `<span>${esc(other.name.split(" ")[0])} teaches you <strong>${esc(r.offerSkill)}</strong></span>
         <span class="swap-arrow">⇄</span>
         <span>You teach <strong>${esc(r.wantSkill)}</strong></span>`
      : `<span>You teach <strong>${esc(r.offerSkill)}</strong></span>
         <span class="swap-arrow">⇄</span>
         <span>${esc(other.name.split(" ")[0])} teaches you <strong>${esc(r.wantSkill)}</strong></span>`;
    return `
    <article class="request-card">
      <div class="request-head">
        ${avatar(other)}
        <div>
          <h3>${esc(other.name)}</h3>
          <p class="card-meta">📍 ${esc(other.city)} · ${timeAgo(r.createdAt)}</p>
        </div>
        <span class="status-pill status-${r.status}" style="margin-left:auto">${r.status}</span>
      </div>
      <div class="swap-line">${teachLine}</div>
      ${r.message ? `<p class="request-msg">“${esc(r.message)}”</p>` : ""}
      <div class="request-actions">
        <button class="btn btn-ghost btn-sm" data-action="view" data-id="${esc(other.id)}">View profile</button>
        ${r.direction === "inbox" && r.status === "pending" ? `
          <button class="btn btn-primary btn-sm" data-respond="accepted" data-id="${esc(r.id)}">Accept swap ⇄</button>
          <button class="btn btn-danger-ghost btn-sm" data-respond="declined" data-id="${esc(r.id)}">Decline</button>` : ""}
        ${r.status === "accepted" ? `<a class="btn btn-lime btn-sm" href="#/messages/${esc(r.id)}">Open messages →</a>` : ""}
      </div>
    </article>`;
  }

  async function load() {
    listEl.innerHTML = skeletons(2);
    try {
      const { requests } = await api.requests(box);
      listEl.innerHTML = requests.length
        ? requests.map(requestCard).join("")
        : emptyState(
            box === "inbox" ? "No requests yet" : "Nothing sent yet",
            box === "inbox"
              ? "When someone wants to swap with you, it'll show up here."
              : "Find someone in Explore and propose your first swap.",
            `<p style="margin-top:1rem"><a class="btn btn-primary btn-sm" href="#/explore">Explore people</a></p>`);
      bindCardActions(listEl);
      listEl.querySelectorAll("[data-respond]").forEach((btn) =>
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await api.respondRequest(btn.dataset.id, btn.dataset.respond);
            toast(btn.dataset.respond === "accepted"
              ? "Swap accepted! Messaging is open ⇄"
              : "Request declined");
            refreshBadge();
            load();
          } catch (e) { toast(e.message, true); btn.disabled = false; }
        }));
    } catch (e) {
      listEl.innerHTML = emptyState("Couldn't load requests", e.message);
    }
  }

  main.querySelectorAll("[data-box]").forEach((tab) =>
    tab.addEventListener("click", () => {
      box = tab.dataset.box;
      main.querySelectorAll("[data-box]").forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", t === tab);
      });
      load();
    }));
  load();
}

/* ---------------- messages ---------------- */
async function viewMessages(openRequestId = null) {
  setActiveNav("messages");
  main.innerHTML = `
    <div class="page-head">
      <span class="section-label">Messages</span>
      <h1>Your swap chats</h1>
      <p>Chats open automatically when a swap is accepted. Plan sessions, share progress, keep it friendly.</p>
    </div>
    <div id="messages-root">${skeletons(2)}</div>`;
  const root = document.getElementById("messages-root");

  let threads;
  try {
    ({ threads } = await api.threads());
  } catch (e) {
    root.innerHTML = emptyState("Couldn't load messages", e.message);
    return;
  }
  if (!threads.length) {
    root.innerHTML = emptyState("No chats yet",
      "Accept a swap request (or get yours accepted) and your chat will appear here.",
      `<p style="margin-top:1rem"><a class="btn btn-primary btn-sm" href="#/requests">See requests</a></p>`);
    return;
  }

  const activeId = threads.some((t) => t.requestId === openRequestId)
    ? openRequestId : threads[0].requestId;

  root.innerHTML = `
    <div class="messages-layout">
      <div class="thread-list" role="list" aria-label="Conversations">
        ${threads.map((t) => `
          <button class="thread-item ${t.requestId === activeId ? "active" : ""}"
            data-thread="${esc(t.requestId)}" role="listitem"
            aria-current="${t.requestId === activeId}">
            ${avatar(t.other, "avatar-sm")}
            <span><strong>${esc(t.other.name)}</strong>
            <small>${t.lastMessage ? esc(t.lastMessage.text) : "Say hello 👋"}</small></span>
          </button>`).join("")}
      </div>
      <section class="panel chat-panel" id="chat-panel" aria-label="Conversation"></section>
    </div>`;

  root.querySelectorAll("[data-thread]").forEach((btn) =>
    btn.addEventListener("click", () => {
      location.hash = `#/messages/${btn.dataset.thread}`;
    }));

  const thread = threads.find((t) => t.requestId === activeId);
  const panel = document.getElementById("chat-panel");
  panel.innerHTML = `<p class="result-meta">Loading conversation…</p>`;
  try {
    const { threads: full } = await api.thread(activeId);
    const msgs = full.find((t) => t.requestId === activeId)?.messages || [];
    panel.innerHTML = `
      <div class="chat-head">
        <div class="card-top">
          ${avatar(thread.other)}
          <div>
            <h3 style="margin:0">${esc(thread.other.name)}</h3>
            <p class="card-meta">📍 ${esc(thread.other.city)} · swapping
              <strong>${esc(thread.offerSkill)}</strong> ⇄ <strong>${esc(thread.wantSkill)}</strong></p>
          </div>
        </div>
      </div>
      <div class="chat-scroll" id="chat-scroll">
        ${msgs.map((m) => `
          <div class="bubble ${m.fromId === state.me?.id ? "bubble-me" : "bubble-them"}">
            ${esc(m.text)}<small>${timeAgo(m.createdAt)}</small>
          </div>`).join("") || '<p class="result-meta">No messages yet — say hello 👋</p>'}
      </div>
      <form class="chat-form" id="chat-form">
        <label class="sr-only" for="chat-input" hidden>Message</label>
        <input class="input" id="chat-input" placeholder="Message ${esc(thread.other.name.split(" ")[0])}…"
          maxlength="1000" autocomplete="off" />
        <button class="btn btn-primary" type="submit">Send</button>
      </form>`;
    const scroll = document.getElementById("chat-scroll");
    scroll.scrollTop = scroll.scrollHeight;
    document.getElementById("chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("chat-input");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      try {
        const { message } = await api.sendMessage(activeId, text);
        scroll.insertAdjacentHTML("beforeend", `
          <div class="bubble bubble-me">${esc(message.text)}<small>now</small></div>`);
        scroll.scrollTop = scroll.scrollHeight;
      } catch (err) { toast(err.message, true); input.value = text; }
    });
  } catch (e) {
    panel.innerHTML = emptyState("Couldn't load chat", e.message);
  }
}

/* ---------------- my profile ---------------- */
async function viewProfile() {
  setActiveNav("profile");
  main.innerHTML = `<div class="page-head">
      <span class="section-label">My profile</span>
      <h1>Your swap card</h1>
      <p>This is how people find you. Strong teach list + clear learn list = better matches.</p>
    </div><div id="profile-root">${skeletons(2)}</div>`;
  const root = document.getElementById("profile-root");

  let me;
  try {
    ({ profile: me } = await api.me());
    state.me = me;
  } catch (e) {
    root.innerHTML = emptyState("Couldn't load your profile", e.message);
    return;
  }
  const skillsToText = (list) => list.map((s) => s.skill).join(", ");
  const textToSkills = (text) =>
    text.split(",").map((s) => s.trim()).filter(Boolean).map((skill) => ({ skill }));

  root.innerHTML = `
    <div class="profile-layout">
      <aside class="panel profile-summary" aria-label="Profile preview">
        ${avatar(me, "avatar-lg")}
        <h2>${esc(me.name)}</h2>
        <p class="card-headline">${esc(me.headline)}</p>
        <p class="card-meta">📍 ${esc(me.city)} · ${esc(me.mode || "Online")}</p>
        <p class="card-meta">★ ${Number(me.rating).toFixed(1)} · ${me.swapsDone} swaps done</p>
        <div class="skill-block" style="margin-top:1rem"><small>Can teach</small>
          <div class="chip-row">${me.teach.map((s) => skillChip(s)).join("")}</div></div>
        <div class="skill-block" style="margin-top:.8rem"><small>Wants to learn</small>
          <div class="chip-row">${me.learn.map((s) => skillChip(s, true)).join("")}</div></div>
      </aside>
      <form class="panel" id="profile-form" aria-label="Edit profile">
        <div class="form-grid">
          <div class="field"><label for="p-name">Name</label>
            <input class="input" id="p-name" value="${esc(me.name)}" maxlength="60" required /></div>
          <div class="field"><label for="p-city">City</label>
            <input class="input" id="p-city" value="${esc(me.city)}" maxlength="60" required /></div>
          <div class="field full"><label for="p-headline">Headline</label>
            <input class="input" id="p-headline" value="${esc(me.headline)}" maxlength="120"
              placeholder="Storytelling creator · reel editor" /></div>
          <div class="field full"><label for="p-bio">About you</label>
            <textarea class="input" id="p-bio" maxlength="600">${esc(me.bio)}</textarea></div>
          <div class="field"><label for="p-teach">I can teach</label>
            <input class="input" id="p-teach" value="${esc(skillsToText(me.teach))}"
              placeholder="Video Editing, Storytelling" />
            <span class="hint">Comma-separated. Categories are auto-detected.</span></div>
          <div class="field"><label for="p-learn">I want to learn</label>
            <input class="input" id="p-learn" value="${esc(skillsToText(me.learn))}"
              placeholder="Guitar, Coding" />
            <span class="hint">These drive your match %.</span></div>
          <div class="field"><label for="p-mode">Session mode</label>
            <select class="input" id="p-mode">
              ${["Online", "In person", "Online + in person"].map((m) =>
                `<option ${me.mode === m ? "selected" : ""}>${m}</option>`).join("")}
            </select></div>
          <div class="field"><label for="p-languages">Languages</label>
            <input class="input" id="p-languages" value="${esc((me.languages || []).join(", "))}"
              placeholder="English, Hindi" /></div>
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">Save profile</button>
          <span class="saved-note" id="saved-note" role="status"></span>
        </div>
      </form>
    </div>`;

  document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      const { profile } = await api.updateMe({
        name: document.getElementById("p-name").value,
        city: document.getElementById("p-city").value,
        headline: document.getElementById("p-headline").value,
        bio: document.getElementById("p-bio").value,
        teach: textToSkills(document.getElementById("p-teach").value),
        learn: textToSkills(document.getElementById("p-learn").value),
        mode: document.getElementById("p-mode").value,
        languages: document.getElementById("p-languages").value
          .split(",").map((s) => s.trim()).filter(Boolean),
      });
      state.me = profile;
      await loadMe();
      toast("Profile saved — matches updated ⇄");
      viewProfile();
    } catch (err) {
      toast(err.message, true);
      btn.disabled = false; btn.textContent = "Save profile";
    }
  });
}

/* ---------------- router ---------------- */
function router() {
  const hash = location.hash || "#/";
  const [, page, param] = hash.split("/");
  window.scrollTo({ top: 0 });
  if (page === "explore") viewExplore();
  else if (page === "requests") viewRequests();
  else if (page === "messages") viewMessages(param || null);
  else if (page === "profile") viewProfile();
  else viewHome();
  refreshBadge();
}

window.addEventListener("hashchange", router);
loadMe().then(router);
