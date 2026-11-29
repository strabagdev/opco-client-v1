import { writePublicationMetadata } from "./release-identity.mjs";
import { prepareThemeAssets } from "./generate-theme-assets.mjs";
import { createHash } from "node:crypto";
import { copyFile, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const distRoot = join(repoRoot, "dist");
const publicRoot = join(repoRoot, "public");
const manifestSource = join(publicRoot, "manifest.json");
const manifestTarget = join(distRoot, "manifest.json");
const indexPath = join(distRoot, "index.html");
const swPath = join(distRoot, "sw.js");
const iconSources = [
  { source: join(repoRoot, "assets", "favicon.png"), target: join(distRoot, "favicon.png") },
  { source: join(repoRoot, "assets", "icon.png"), target: join(distRoot, "icon.png") },
];
const precacheExtensions = new Set([
  ".css",
  ".html",
  ".ico",
  ".js",
  ".json",
  ".png",
  ".svg",
  ".ttf",
  ".wasm",
  ".woff",
  ".woff2",
]);

if (isMainModule()) {
  await generateAppShell();
}

export async function generateAppShell(identity) {
  await copyFile(manifestSource, manifestTarget);
  await Promise.all(iconSources.map((icon) => copyFile(icon.source, icon.target)));
  await ensureManifestLink();
  await writeFile(indexPath, await prepareThemeAssets(repoRoot, distRoot, await readFile(indexPath, "utf8")));

  const release = await writePublicationMetadata(repoRoot, identity);
  const files = await listPrecacheFiles(distRoot);
  const hash = createHash("sha256");

  for (const file of files) {
    hash.update(file);
    hash.update(await readFile(join(distRoot, file.replace(/^\//, ""))));
  }

  const buildHash = hash.digest("hex").slice(0, 16);
  const precacheUrls = Array.from(new Set(["/", "/index.html", ...files])).sort();

  await writeFile(swPath, serviceWorkerSource({ buildHash, precacheUrls, release }));

  console.log(`Generated offline app shell service worker ${buildHash} with ${precacheUrls.length} resources.`);
}

function isMainModule() {
  return process.argv[1] ? import.meta.url === pathToFileURL(process.argv[1]).href : false;
}

async function ensureManifestLink() {
  const html = await readFile(indexPath, "utf8");

  if (html.includes('rel="manifest"')) {
    return;
  }

  await writeFile(
    indexPath,
    html.replace(
      "</head>",
      '  <link rel="manifest" href="/manifest.json"/><meta name="theme-color" content="#135d66"/></head>',
    ),
  );
}

async function listPrecacheFiles(root, prefix = "") {
  const entries = await readdir(join(root, prefix), { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (["sw.js", "version.json"].includes(entry.name)) {
      continue;
    }

    const child = prefix ? `${prefix}${sep}${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      files.push(...await listPrecacheFiles(root, child));
      continue;
    }

    if (!entry.isFile() || !precacheExtensions.has(extname(entry.name))) {
      continue;
    }

    const fileStat = await stat(join(root, child));

    if (fileStat.size <= 0) {
      continue;
    }

    files.push(`/${relative(root, join(root, child)).split(sep).join("/")}`);
  }

  return files;
}

export function serviceWorkerSource({
  buildHash,
  precacheUrls,
  release = null,
}) {
  return `const SHELL_CACHE = "opco-shell-${buildHash}";
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};
const RELEASE = ${JSON.stringify(release)};
const API_HOSTS = new Set(["web.opco.cl"]);
let shellReady = false;
let missingResources = [];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(verifyReleaseExecutable)
      .then(refreshShellStatus)
      .then(() => {
        if (!shellReady) {
          throw new Error("Offline app shell precache incomplete.");
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("opco-shell-") && key !== SHELL_CACHE)
        .map((key) => caches.delete(key))))
      .then(refreshShellStatus)
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const url = new URL(event.request.url);

  if (url.pathname.startsWith("/api/") || (API_HOSTS.has(url.hostname) && url.pathname.startsWith("/api/v1/"))) {
    return;
  }

  if (url.pathname === "/version.json") {
    event.respondWith(fetch(new Request(event.request, { cache: "no-store" })));
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cachedShell = await caches.match("/index.html");

        if (cachedShell) {
          return cachedShell;
        }

        return Response.error();
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached ?? fetch(event.request))
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "OPCO_ACTIVATE_RELEASE") {
    if (event.data.bundleSHA256 === RELEASE?.bundleSHA256) event.waitUntil(self.skipWaiting());
    return;
  }
  if (event.data?.type !== "OPCO_SHELL_STATUS") {
    return;
  }

  event.waitUntil(
    refreshShellStatus().then(async () => {
      event.ports[0]?.postMessage({
        release: RELEASE,
        clientCount: (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).length,
        shellCacheVersion: SHELL_CACHE,
        shellReady,
        missingResources,
      });
    })
  );
});

async function verifyReleaseExecutable() {
  if (!RELEASE) return; // local unversioned development shell
  const cache = await caches.open(SHELL_CACHE);
  const response = await cache.match(RELEASE.bundle);
  if (!response) throw new Error("Publication executable missing.");
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer())),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (digest !== RELEASE.bundleSHA256) throw new Error("Publication executable mismatch.");
}

async function refreshShellStatus() {
  const cache = await caches.open(SHELL_CACHE);
  const missing = [];

  for (const url of PRECACHE_URLS) {
    const cached = await cache.match(url);

    if (!cached) {
      missing.push(url);
    }
  }

  missingResources = missing;
  shellReady = missing.length === 0;
}
`;
}
