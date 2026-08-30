/* global console, process */

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationDir = join(root, "supabase", "migrations");
const outputPath = join(root, "docs", "db-schema.md");
const migrationNames = readdirSync(migrationDir).filter((name) => name.endsWith(".sql")).sort();
const sources = migrationNames.map((name) => ({ name, sql: readFileSync(join(migrationDir, name), "utf8") }));
const digest = createHash("sha256")
  .update(sources.map(({ name, sql }) => `${name}\0${sql}`).join("\0"))
  .digest("hex")
  .slice(0, 16);

const tables = new Map();
const rlsTables = new Set();
const functions = new Set();

function splitDefinitions(block) {
  const definitions = [];
  let current = "";
  let depth = 0;
  let quote = null;
  for (const char of block) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
    } else if (char === "(") {
      depth += 1;
      current += char;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
      current += char;
    } else if (char === "," && depth === 0) {
      definitions.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) definitions.push(current.trim());
  return definitions;
}

function addColumn(tableName, definition, sourceName) {
  const clean = definition.replace(/\s+/g, " ").trim();
  if (!clean || /^(constraint|primary key|unique|check|foreign key)\b/i.test(clean)) return;
  const match = clean.match(/^"?([a-z_][a-z0-9_]*)"?\s+(.+)$/i);
  if (!match) return;
  const [, name, remainder] = match;
  const boundary = remainder.search(/\s+(?:not null|null|default|references|check|generated|primary key|unique|constraint)\b/i);
  const type = (boundary === -1 ? remainder : remainder.slice(0, boundary)).trim();
  if (!tables.has(tableName)) tables.set(tableName, { columns: new Map(), sources: new Set() });
  const table = tables.get(tableName);
  if (!table.columns.has(name)) table.columns.set(name, type);
  table.sources.add(sourceName);
}

for (const { name: sourceName, sql } of sources) {
  const createPattern = /create\s+table\s+if\s+not\s+exists\s+public\.([a-z_][a-z0-9_]*)\s*\(([\s\S]*?)\n\);/gi;
  for (const match of sql.matchAll(createPattern)) {
    for (const definition of splitDefinitions(match[2])) addColumn(match[1], definition, sourceName);
  }

  const addPattern = /alter\s+table\s+public\.([a-z_][a-z0-9_]*)\s+add\s+column\s+if\s+not\s+exists\s+([a-z_][a-z0-9_]*)\s+([^;]+);/gi;
  for (const match of sql.matchAll(addPattern)) addColumn(match[1], `${match[2]} ${match[3]}`, sourceName);

  for (const match of sql.matchAll(/alter\s+table\s+public\.([a-z_][a-z0-9_]*)\s+enable\s+row\s+level\s+security/gi)) rlsTables.add(match[1]);
  for (const match of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z_][a-z0-9_]*)/gi)) functions.add(match[1]);
}

const lines = [
  "# Database schema snapshot",
  "",
  "Generated from committed Supabase migrations. Do not edit by hand.",
  "",
  `Migration digest: \`${digest}\``,
  "",
  "| Table | Columns | RLS enabled in migrations |",
  "|---|---|---|"
];

for (const [tableName, table] of [...tables.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const columns = [...table.columns.entries()].map(([name, type]) => `\`${name}\` ${type}`).join(", ");
  lines.push(`| \`${tableName}\` | ${columns} | ${rlsTables.has(tableName) ? "enabled" : "not found"} |`);
}

lines.push("", "## Database functions", "");
for (const name of [...functions].sort()) lines.push(`- \`public.${name}(...)\``);
lines.push("", "## Sources", "");
for (const name of migrationNames) lines.push(`- \`supabase/migrations/${name}\``);
lines.push("", "This is a navigation reference, not proof of remote migration state. Use live metadata for production-sensitive work.", "");

const generated = lines.join("\n");
if (process.argv.includes("--write")) {
  writeFileSync(outputPath, generated);
  console.log(`wrote ${relative(root, outputPath)} (${tables.size} tables, digest ${digest})`);
} else if (process.argv.includes("--check")) {
  const current = readFileSync(outputPath, "utf8");
  if (current !== generated) {
    console.error("docs/db-schema.md is stale. Run npm run docs:schema after reviewing migration changes.");
    process.exit(1);
  }
  console.log(`schema snapshot current (${digest})`);
} else {
  console.error("Use --write or --check.");
  process.exit(2);
}
