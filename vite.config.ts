import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { parse } from "yaml";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Turn lab and lesson files into plain data at build time, so the browser needs no YAML parser. */
const content: Plugin = {
  name: "lab-content",
  transform(code, id) {
    if (id.endsWith(".yaml")) return { code: `export default ${JSON.stringify(parse(code))}`, map: null };
    if (!id.endsWith(".md")) return;
    const [, front, body] = /^---\r?\n([^]*?)\r?\n---\r?\n([^]*)$/.exec(code)!;
    return { code: `export default ${JSON.stringify({ ...parse(front!), body })}`, map: null };
  },
};

// The preview sends the same security headers as the live site, so the browser tests run under them.
const { headers } = JSON.parse(readFileSync(new URL("vercel.json", import.meta.url), "utf8")) as {
  headers: { headers: { key: string; value: string }[] }[];
};

/** After the first load the app works offline: a service worker stores every built file. */
const offline: Plugin = {
  name: "offline",
  apply: "build",
  enforce: "post",
  generateBundle(_options, bundle) {
    const files = ["/", ...Object.keys(bundle).filter((f) => !/\.(html|md)$/.test(f)).map((f) => `/${f}`)];
    const page = bundle["index.html"];
    const version = createHash("sha256")
      .update(JSON.stringify([files, page?.type === "asset" ? String(page.source) : ""]))
      .digest("hex")
      .slice(0, 12);
    this.emitFile({
      type: "asset",
      fileName: "sw.js",
      source: `const CACHE = "san-lab-${version}";
const FILES = ${JSON.stringify(files)};
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith("san-lab-") && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === "navigate" ? "/" : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(wanted, { ignoreVary: true })).then((hit) => hit ?? fetch(e.request)));
});
`,
    });
  },
};

export default defineConfig({
  plugins: [react(), content, offline],
  build: { license: { fileName: "licenses.md" } }, // the packages in the build ask for their notices to be kept
  preview: { headers: Object.fromEntries(headers[0]!.headers.map((h) => [h.key, h.value])) },
  test: { include: ["tests/*.test.ts"] },
});
