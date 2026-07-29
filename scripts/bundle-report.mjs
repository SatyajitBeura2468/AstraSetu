import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const manifestPath = resolve(root, ".next", "build-manifest.json");
if (!existsSync(manifestPath)) {
  console.error("Build artifacts are missing. Run npm run build first.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const files = new Set([
  ...(manifest.lowPriorityFiles ?? []),
  ...Object.values(manifest.pages ?? {}).flat(),
]);
const rows = [...files]
  .filter((file) => file.endsWith(".js"))
  .map((file) => {
    const path = resolve(root, ".next", file);
    return { file, bytes: existsSync(path) ? statSync(path).size : 0 };
  })
  .sort((a, b) => b.bytes - a.bytes);

console.table(rows.slice(0, 20).map(({ file, bytes }) => ({
  file,
  kibibytes: (bytes / 1024).toFixed(1),
})));
console.log(`Total listed JS: ${(rows.reduce((sum, row) => sum + row.bytes, 0) / 1024).toFixed(1)} KiB`);
