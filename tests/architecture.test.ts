import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const engine = new URL("../src/engine/", import.meta.url);

// src/engine/tsconfig.json has no DOM types, so any use of the DOM here also fails the type check.
test("zoning has no vendor words", () => {
  expect(readFileSync(new URL("zoning.ts", engine), "utf8")).not.toMatch(/brocade|cisco|fabric os|nx-?os|cfgenable/i);
});

test("engine files import only other engine files", () => {
  const files = readdirSync(engine).filter((f) => f.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const source = readFileSync(new URL(file, engine), "utf8");
    const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]!);
    for (const path of imports) expect(path, file).toMatch(/^\.\/[a-z]+$/);
  }
});
