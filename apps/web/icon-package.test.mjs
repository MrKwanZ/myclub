import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const webRoot = path.dirname(fileURLToPath(import.meta.url));
const skipDirs = new Set(["node_modules", "e2e"]);

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (skipDirs.has(entry.name) || entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(fullPath)));
    } else if (/\.(tsx|ts|css|json)$/.test(entry.name) && entry.name !== "package-lock.json") {
      files.push(fullPath);
    }
  }
  return files;
}

test("web source does not reference Gravity UI", async () => {
  const files = await sourceFiles(webRoot);
  const hits = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    if (text.includes("@gravity-ui") || text.includes("gravity-ui")) hits.push(path.relative(webRoot, file));
  }
  assert.deepEqual(hits, []);
});

test("navigation and account use the required Lucide icons", async () => {
  const shell = await readFile(path.join(webRoot, "components/Shell.tsx"), "utf8");
  const account = await readFile(path.join(webRoot, "app/(club)/account/page.tsx"), "utf8");
  assert.match(shell, /from "lucide-react"/);
  assert.match(shell, /label: "Dashboard", icon: Gauge/);
  assert.match(shell, /label: "Roster", icon: FileUser/);
  assert.match(shell, /label: "Lineup", icon: RectangleCircle/);
  assert.match(shell, /label: "Inventory", icon: Package/);
  assert.match(account, /from "lucide-react"/);
  assert.match(account, /icon=\{User\} label="Personal"/);
});
