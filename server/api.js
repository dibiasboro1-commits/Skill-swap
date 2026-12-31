// REST API handlers. Pure functions over the db object where possible so the
// logic stays testable; index.js owns HTTP plumbing.
import { loadDb, saveDb, nextId } from "./db.js";
import { CATEGORIES, ME_ID } from "./seed.js";

const norm = (s) => String(s ?? "").trim().toLowerCase();
const skillNames = (list = []) => list.map((s) => norm(s.skill));

/** Match score 0–100 between "me" and another profile.
 *  Half from: they teach what I want. Half from: I teach what they want. */
export function matchScore(me, other) {
  if (!me || !other || me.id === other.id) return null;
  const theyTeachIWant = skillNames(other.teach).filter((s) =>
    skillNames(me.learn).includes(s),
  ).length;
  const iTeachTheyWant = skillNames(me.teach).filter((s) =>
    skillNames(other.learn).includes(s),
  ).length;
  const a = me.learn.length ? theyTeachIWant / me.learn.length : 0;
  const b = other.learn.length ? iTeachTheyWant / other.learn.length : 0;
  if (theyTeachIWant === 0 && iTeachTheyWant === 0) return 8; // baseline discovery
  return Math.min(98, Math.round(20 + a * 45 + b * 35));
}

function decorate(db, profile) {
  const me = db.profiles.find((p) => p.id === ME_ID);
  return { ...profile, match: matchScore(me, profile) };
}

function validateProfileInput(body, { partial = false } = {}) {
  const errors = [];
  const clean = {};
  const str = (key, max, required) => {
    if (body[key] === undefined) {
      if (required && !partial) errors.push(`${key} is required`);
      return;
    }
    const v = String(body[key]).trim();
    if (required && !v) errors.push(`${key} cannot be empty`);
    if (v.length > max) errors.push(`${key} must be ≤ ${max} characters`);
    clean[key] = v;
  };
  str("name", 60, true);
  str("headline", 120, false);
  str("city", 60, true);
  str("bio", 600, false);
  str("mode", 40, false);

  const skillList = (key) => {
    if (body[key] === undefined) {
      if (!partial) clean[key] = [];
      return;
    }
    if (!Array.isArray(body[key])) return errors.push(`${key} must be an array`);
    clean[key] = body[key]
      .slice(0, 8)
      .map((s) => {
        const skill = String(s?.skill ?? s ?? "").trim().slice(0, 40);
        const category = CATEGORIES[s?.category] ? s.category : guessCategory(skill);
        const level = ["Beginner", "Intermediate", "Advanced"].includes(s?.level)
          ? s.level
          : undefined;
        return level ? { skill, category, level } : { skill, category };
      })
      .filter((s) => s.skill);
  };
  skillList("teach");
  skillList("learn");

  if (body.languages !== undefined) {
    clean.languages = Array.isArray(body.languages)
      ? body.languages.map((l) => String(l).trim().slice(0, 30)).filter(Boolean).slice(0, 6)
      : errors.push("languages must be an array");
  }
  return { errors, clean };
}

const CATEGORY_HINTS = [
  [/guitar|piano|music|sing|violin|drum/i, "Music"],
  [/video|reel|edit|story|motion|youtube/i, "Video"],
  [/code|coding|web|python|data|marketing|seo|app/i, "Tech"],
  [/math|physics|chemistry|study|exam/i, "Study"],
  [/english|hindi|assamese|language|ielts|speak/i, "Language"],
  [/design|figma|ui|ux|graphic/i, "Design"],
  [/cook|baking|food/i, "Food"],
  [/fitness|yoga|gym|training/i, "Fitness"],
  [/photo|camera|lightroom/i, "Photo"],
];
function guessCategory(skill) {
  for (const [re, cat] of CATEGORY_HINTS) if (re.test(skill)) return cat;
  return "Life";
}

// Each handler returns { status, body }.
export const api = {
  health: () => ({ status: 200, body: { ok: true, service: "skillswap" } }),

  stats() {
    const db = loadDb();
    const skills = new Set();
    const cities = new Set();
    for (const p of db.profiles) {
      cities.add(p.city);
      for (const s of [...p.teach, ...p.learn]) skills.add(s.skill);
    }
    return {
      status: 200,
      body: {
        profiles: db.profiles.length,
        skills: skills.size,
        cities: cities.size,
        swaps: db.requests.filter((r) => r.status === "accepted").length +
          db.profiles.reduce((n, p) => n + (p.swapsDone || 0), 0),
        categories: CATEGORIES,
        cityList: [...cities].sort(),
        skillList: [...skills].sort(),
      },
    };
  },

  listProfiles(query) {
    const db = loadDb();
    const search = norm(query.get("search"));
    const city = norm(query.get("city"));
    const category = query.get("category") || "";
    const skill = norm(query.get("skill"));
    const sort = query.get("sort") || "match";

    let list = db.profiles.filter((p) => p.id !== ME_ID);
    if (city) list = list.filter((p) => norm(p.city) === city);
    if (category)
      list = list.filter((p) =>
        [...p.teach, ...p.learn].some((s) => s.category === category),
      );
    if (skill)
      list = list.filter((p) =>
        [...p.teach, ...p.learn].some((s) => norm(s.skill).includes(skill)),
      );
    if (search)
      list = list.filter((p) =>
        norm(
          [p.name, p.headline, p.city, p.bio,
            ...p.teach.map((s) => s.skill), ...p.learn.map((s) => s.skill)].join(" "),
        ).includes(search),
      );

    list = list.map((p) => decorate(db, p));
    if (sort === "match") list.sort((a, b) => (b.match ?? 0) - (a.match ?? 0));
    if (sort === "rating") list.sort((a, b) => b.rating - a.rating);
    if (sort === "swaps") list.sort((a, b) => b.swapsDone - a.swapsDone);
    return { status: 200, body: { profiles: list, count: list.length } };
  },

  getProfile(id) {
    const db = loadDb();
    const p = db.profiles.find((x) => x.id === id);
    if (!p) return { status: 404, body: { error: "Profile not found" } };
    return { status: 200, body: { profile: decorate(db, p) } };
  },

  createProfile(body) {
    const { errors, clean } = validateProfileInput(body || {});
    if (errors.length) return { status: 400, body: { error: errors.join("; ") } };
    const db = loadDb();
    const profile = {
      id: nextId("user"),
      headline: "", bio: "", mode: "Online", languages: [],
      rating: 5.0, swapsDone: 0, joinedAt: new Date().toISOString(),
      ...clean,
    };
    db.profiles.push(profile);
    saveDb();
    return { status: 201, body: { profile: decorate(db, profile) } };
  },

  updateProfile(id, body) {
    // Until real auth exists, only the demo user profile is editable.
    // Prevents IDOR: editing someone else's profile by guessing an id.
    if (id !== ME_ID)
      return { status: 403, body: { error: "You can only edit your own profile" } };
    const db = loadDb();
    const p = db.profiles.find((x) => x.id === id);
    if (!p) return { status: 404, body: { error: "Profile not found" } };
    const { errors, clean } = validateProfileInput(body || {}, { partial: true });
    if (errors.length) return { status: 400, body: { error: errors.join("; ") } };
    Object.assign(p, clean);
    saveDb();
    return { status: 200, body: { profile: decorate(db, p) } };
  },

  me: () => api.getProfile(ME_ID),
  updateMe: (body) => api.updateProfile(ME_ID, body),

  listRequests(query) {
    const db = loadDb();
    const box = query.get("box") || "all";
    let list = db.requests.filter(
      (r) => r.fromId === ME_ID || r.toId === ME_ID,
    );
    if (box === "inbox") list = list.filter((r) => r.toId === ME_ID);
    if (box === "sent") list = list.filter((r) => r.fromId === ME_ID);
    const byId = Object.fromEntries(db.profiles.map((p) => [p.id, p]));
    const enriched = list
      .map((r) => ({
        ...r,
        from: byId[r.fromId] ? decorate(db, byId[r.fromId]) : null,
        to: byId[r.toId] ? decorate(db, byId[r.toId]) : null,
        direction: r.toId === ME_ID ? "inbox" : "sent",
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { status: 200, body: { requests: enriched } };
  },

  createRequest(body) {
    const db = loadDb();
    const to = db.profiles.find((p) => p.id === body?.toProfileId);
    if (!to) return { status: 404, body: { error: "That profile does not exist" } };
    if (to.id === ME_ID) return { status: 400, body: { error: "You cannot swap with yourself" } };
    const offerSkill = String(body.offerSkill || "").trim().slice(0, 40);
    const wantSkill = String(body.wantSkill || "").trim().slice(0, 40);
    const message = String(body.message || "").trim().slice(0, 800);
    if (!offerSkill || !wantSkill)
      return { status: 400, body: { error: "Pick a skill to offer and a skill you want" } };
    const duplicate = db.requests.some(
      (r) => r.fromId === ME_ID && r.toId === to.id && r.status === "pending",
    );
    if (duplicate)
      return { status: 409, body: { error: `You already have a pending request to ${to.name}` } };
    const request = {
      id: nextId("req"), fromId: ME_ID, toId: to.id,
      offerSkill, wantSkill, message,
      status: "pending", createdAt: new Date().toISOString(),
    };
    db.requests.push(request);
    saveDb();
    return { status: 201, body: { request } };
  },

  updateRequest(id, body) {
    const db = loadDb();
    const r = db.requests.find((x) => x.id === id);
    if (!r) return { status: 404, body: { error: "Request not found" } };
    const status = body?.status;
    if (!["accepted", "declined"].includes(status))
      return { status: 400, body: { error: "status must be accepted or declined" } };
    if (r.toId !== ME_ID)
      return { status: 403, body: { error: "Only the receiver can respond to this request" } };
    if (r.status !== "pending")
      return { status: 409, body: { error: `Request already ${r.status}` } };
    r.status = status;
    r.respondedAt = new Date().toISOString();
    if (status === "accepted") {
      db.messages.push({
        id: nextId("msg"), requestId: r.id, fromId: ME_ID,
        text: `Swap accepted! I'll teach you ${r.wantSkill}, you teach me ${r.offerSkill}. When shall we start?`,
        createdAt: new Date().toISOString(),
      });
    }
    saveDb();
    return { status: 200, body: { request: r } };
  },

  listMessages(query) {
    const db = loadDb();
    const requestId = query.get("requestId");
    const byId = Object.fromEntries(db.profiles.map((p) => [p.id, p]));
    // Threads = accepted swaps involving me.
    const threads = db.requests
      .filter((r) => r.status === "accepted" && (r.fromId === ME_ID || r.toId === ME_ID))
      .map((r) => {
        const otherId = r.fromId === ME_ID ? r.toId : r.fromId;
        const msgs = db.messages
          .filter((m) => m.requestId === r.id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return {
          requestId: r.id,
          other: byId[otherId] ? decorate(db, byId[otherId]) : null,
          offerSkill: r.offerSkill, wantSkill: r.wantSkill,
          lastMessage: msgs.at(-1) || null,
          messages: requestId === r.id ? msgs : undefined,
        };
      });
    if (requestId && !threads.some((t) => t.requestId === requestId))
      return { status: 404, body: { error: "Thread not found or swap not accepted yet" } };
    return { status: 200, body: { threads } };
  },

  createMessage(body) {
    const db = loadDb();
    const r = db.requests.find((x) => x.id === body?.requestId);
    if (!r || r.status !== "accepted" || (r.fromId !== ME_ID && r.toId !== ME_ID))
      return { status: 403, body: { error: "Messaging opens after a swap is accepted" } };
    const text = String(body.text || "").trim().slice(0, 1000);
    if (!text) return { status: 400, body: { error: "Message cannot be empty" } };
    const message = {
      id: nextId("msg"), requestId: r.id, fromId: ME_ID, text,
      createdAt: new Date().toISOString(),
    };
    db.messages.push(message);
    saveDb();
    return { status: 201, body: { message } };
  },
};
