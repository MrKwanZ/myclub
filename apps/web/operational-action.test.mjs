import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(root, "app/globals.css"), "utf8");

assert.match(css, /--accent-green:\s*#1aae39;/);
assert.match(css, /\.button\.operational-action\.button--primary\s*\{[\s\S]*--button-bg:\s*var\(--accent-green\)/);