// Tiny JSON-file database. Zero dependencies, human-readable, easy to reset:
// delete data/db.json and restart to get fresh seed data.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { seedData } from "./seed.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DB_PATH = join(root, "data", "db.json");

let cache = null;

export function loadDb() {
  if (cache) return cache;
  if (existsSync(DB_PATH)) {
    try {
      cache = JSON.parse(readFileSync(DB_PATH, "utf8"));
      return cache;
    } catch {
      // Corrupt file — fall through and re-seed rather than crash.
    }
  }
  cache = seedData();
  saveDb();
  return cache;
}

export function saveDb() {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  writeFileSync(DB_PATH, JSON.stringify(cache, null, 2) + "\n", "utf8");
}

export function nextId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
