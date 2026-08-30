/* global console, process */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const required = [
  "AGENTS.md",
  "ARCHITECTURE.md",
  "PRODUCT.md",
  "DESIGN.md",
  "docs/README.md",
  "docs/signals.md",
  "docs/control-room.md",
  "docs/discovery-automation.md",
  "docs/exa.md",
  "docs/db.md",
  "docs/db-schema.md",
  "docs/outreach-integrations.md",
  "docs/code-intelligence.md"
];

const errors = [];
for (const file of required) if (!existsSync(join(root, file))) errors.push(`missing ${file}`);

const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
const agentLines = agents.trimEnd().split(/\r?\n/).length;
if (agentLines > 100) errors.push(`AGENTS.md has ${agentLines} lines; limit is 100`);

const index = readFileSync(join(root, "docs/README.md"), "utf8");
for (const match of index.matchAll(/\[[^\]]+\]\(([^)]+\.md)\)/g)) {
  if (!existsSync(join(root, "docs", match[1]))) errors.push(`docs index link missing: ${match[1]}`);
}

const redirects = new Map([
  ["app/dashboard/page.tsx", "/signals"],
  ["app/opportunities/page.tsx", "/signals"],
  ["app/companies/page.tsx", "/signals"],
  ["app/monitoring/page.tsx", "/control-room"],
  ["app/runs/page.tsx", "/control-room"],
  ["app/review/page.tsx", "/control-room#company-review"]
]);
for (const [file, target] of redirects) {
  const source = readFileSync(join(root, file), "utf8");
  if (!source.includes(`redirect("${target}`)) errors.push(`${file} must redirect to ${target}`);
}

const requiredMarkers = new Map([
  ["app/page.tsx", ['redirect("/signals")']],
  ["app/layout.tsx", ["<AppNav"]],
  ["automation/src/search/provider.ts", ["export interface SearchProvider"]],
  ["automation/src/workflow.ts", ["loadMonitoringTerms", "recordSearchQueries"]],
  ["ARCHITECTURE.md", ["SUPABASE_SECRET_KEY", "provider-neutral"]]
]);
for (const [file, markers] of requiredMarkers) {
  const source = readFileSync(join(root, file), "utf8");
  for (const marker of markers) if (!source.includes(marker)) errors.push(`${file} missing architecture marker: ${marker}`);
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
console.log(`focused doc checks pass; AGENTS.md ${agentLines}/100 lines; ${required.length} required files present`);
