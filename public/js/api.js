// Thin fetch wrapper around the SkillSwap REST API.
async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const qs = (params) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : "";
};

export const api = {
  stats: () => request("/api/stats"),
  profiles: (params = {}) => request(`/api/profiles${qs(params)}`),
  profile: (id) => request(`/api/profiles/${encodeURIComponent(id)}`),
  me: () => request("/api/me"),
  updateMe: (body) =>
    request("/api/me", { method: "PUT", body: JSON.stringify(body) }),
  requests: (box = "all") => request(`/api/requests${qs({ box })}`),
  createRequest: (body) =>
    request("/api/requests", { method: "POST", body: JSON.stringify(body) }),
  respondRequest: (id, status) =>
    request(`/api/requests/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  threads: () => request("/api/messages"),
  thread: (requestId) => request(`/api/messages${qs({ requestId })}`),
  sendMessage: (requestId, text) =>
    request("/api/messages", {
      method: "POST",
      body: JSON.stringify({ requestId, text }),
    }),
};
