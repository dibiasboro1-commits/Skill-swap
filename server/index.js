// SkillSwap server — zero-dependency Node http server.
// Serves the static frontend from public/ and the REST API under /api/.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./api.js";
import { loadDb } from "./db.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(root, "public");
const PORT = Number(process.env.PORT) || 4173;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("Body too large");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

// Route table: [method, pattern, handler(match, body, query)]
const routes = [
  ["GET", /^\/api\/health$/, () => api.health()],
  ["GET", /^\/api\/stats$/, () => api.stats()],
  ["GET", /^\/api\/profiles$/, (_m, _b, q) => api.listProfiles(q)],
  ["POST", /^\/api\/profiles$/, (_m, b) => api.createProfile(b)],
  ["GET", /^\/api\/profiles\/([\w-]+)$/, (m) => api.getProfile(m[1])],
  ["PUT", /^\/api\/profiles\/([\w-]+)$/, (m, b) => api.updateProfile(m[1], b)],
  ["GET", /^\/api\/me$/, () => api.me()],
  ["PUT", /^\/api\/me$/, (_m, b) => api.updateMe(b)],
  ["GET", /^\/api\/requests$/, (_m, _b, q) => api.listRequests(q)],
  ["POST", /^\/api\/requests$/, (_m, b) => api.createRequest(b)],
  ["PATCH", /^\/api\/requests\/([\w-]+)$/, (m, b) => api.updateRequest(m[1], b)],
  ["GET", /^\/api\/messages$/, (_m, _b, q) => api.listMessages(q)],
  ["POST", /^\/api\/messages$/, (_m, b) => api.createMessage(b)],
];

async function handleApi(req, res, url) {
  for (const [method, pattern, handler] of routes) {
    if (req.method !== method) continue;
    const match = url.pathname.match(pattern);
    if (!match) continue;
    let body = {};
    if (["POST", "PUT", "PATCH"].includes(method)) {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body" });
      }
    }
    const { status, body: payload } = handler(match, body, url.searchParams);
    return sendJson(res, status, payload);
  }
  return sendJson(res, 404, { error: "API route not found" });
}

async function serveStatic(req, res, url) {
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  // Prevent path traversal outside public/.
  const filePath = normalize(join(PUBLIC, pathname));
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403); return res.end("Forbidden");
  }
  try {
    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    // SPA fallback: unknown paths get the app shell.
    try {
      const shell = await readFile(join(PUBLIC, "index.html"));
      res.writeHead(200, { "Content-Type": MIME[".html"] });
      res.end(shell);
    } catch {
      res.writeHead(404); res.end("Not found");
    }
  }
}

loadDb(); // seed on first boot

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) await handleApi(req, res, url);
    else if (req.method === "GET") await serveStatic(req, res, url);
    else { res.writeHead(405); res.end("Method not allowed"); }
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: "Something went wrong on the server" });
  }
}).listen(PORT, () => {
  console.log(`SkillSwap running at http://localhost:${PORT}`);
});
