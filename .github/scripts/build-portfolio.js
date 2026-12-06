// Scans assets/img/portfolio/<category>/ and writes assets/js/data.js
const fs = require("fs");
const path = require("path");

const ROOT = "assets/img/portfolio";
const OUT = "assets/js/data.js";
const EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"]);

// Optional nicer names. Any folder NOT listed here still works automatically.
const LABELS = {
  "portraits-graduation": "Portraits & Graduation",
  "headshots-editorial": "Headshots & Editorial",
  "events-athletics": "Events & Athletics",
};
const titleCase = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const items = [];
const folders = fs.existsSync(ROOT)
  ? fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  : [];

for (const folder of folders) {
  const dir = path.join(ROOT, folder);
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && EXTS.has(path.extname(f.name).toLowerCase()))
    .map((f) => ({ name: f.name, mtime: fs.statSync(path.join(dir, f.name)).mtimeMs }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  for (const { name } of files) {
    items.push({
      id: `${folder}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: titleCase(path.basename(name, path.extname(name))),
      category: folder,
      categoryLabel: LABELS[folder] || titleCase(folder),
      src: path.posix.join(ROOT, folder, name).split("/").map(encodeURIComponent).join("/"),
    });
  }
}

fs.writeFileSync(OUT, `window.PORTFOLIO_ITEMS = ${JSON.stringify(items, null, 2)};\n`);
console.log(`Wrote ${items.length} photos from ${folders.length} folders to ${OUT}`);
