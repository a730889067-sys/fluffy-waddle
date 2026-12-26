import fs from "node:fs";
import { Script } from "node:vm";

const required = [
  "index.html",
  "manifest.webmanifest",
  "sw.js",
  "icon.svg",
  "testcraft/index.html",
  "testcraft/styles.css",
  "testcraft/app.js",
  "testcraft/manifest.webmanifest",
  "testcraft/sw.js",
  "testcraft/icon.svg"
];
for (const file of required) {
  if (!fs.existsSync(file)) throw new Error("Missing required file: " + file);
}

const html = fs.readFileSync("index.html", "utf8");
for (const marker of [
  'id="lang"',
  'id="theme"',
  'id="download"',
  'id="support"',
  "https://github.com/a730889067-sys/fluffy-waddle/releases/download/sakinah-v1.4.3/sakinah-1.4.3.apk",
  "mailto:mmr339452@gmail.com",
  "id=\"appsTitle\"",
  "id=\"headline\"",
  "./manifest.webmanifest",
  "./icon.svg"
]) {
  if (!html.includes(marker)) throw new Error("Matjari static-first home page is missing: " + marker);
}

const scriptStart = html.indexOf("<script>");
const scriptEnd = html.indexOf("</script>", scriptStart);
if (scriptStart < 0 || scriptEnd < 0) throw new Error("Matjari page has no inline application script");
new Script(html.slice(scriptStart + 8, scriptEnd));

const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
if (manifest.name !== "مَتجري" || manifest.start_url !== "./" || !Array.isArray(manifest.icons) || !manifest.icons.length) {
  throw new Error("Invalid Matjari web app manifest");
}

const sw = fs.readFileSync("sw.js", "utf8");
if (!sw.includes("self.registration.unregister()") || !sw.includes("caches.delete(name)")) {
  throw new Error("Legacy service worker cleanup is not configured");
}
if (sw.includes("respondWith")) throw new Error("Cleanup worker must not intercept page requests");

console.log("Matjari checks passed: static home page, language switch, download, support, manifest, cleanup worker and preserved TestCraft files.");
