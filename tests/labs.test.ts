import { describe, expect, test } from "vitest";
import { fosCli } from "../src/cli/fos";
import { Shell } from "../src/cli/shell";
import { runCheck } from "../src/engine/checks";
import { labs } from "../src/labs";
import { markTerms } from "../src/ui/terms";
import { parseLab, type Lab, type RawLab } from "../src/labs/load";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const lessons = import.meta.glob<{ body: string; quiz: { options: string[]; answer: string }[]; links: unknown[] }>(
  "../src/lessons/*.md", { eager: true, import: "default" },
);

test("labs load in learning order", () => {
  expect(labs.map((l) => l.id)).toEqual(["start-here", "read-a-switch", "first-zone"]);
});

describe.each(labs.map((lab) => [lab.id, lab] as const))("lab %s", (id, lab: Lab) => {
  test("each step fails before its solution and passes after it", () => {
    let world = lab.world;
    const shells = Object.fromEntries(lab.consoles.map((c) => [c, new Shell(fosCli(c))]));
    for (const step of lab.steps) {
      const questions = step.checks.filter((c) => c.type === "answer");
      const states = step.checks.filter((c) => c.type !== "answer");
      // Every check must fail first, or it would prove nothing.
      for (const check of step.checks) expect(runCheck(world, check), `${step.title}: ${check.fail}`).toBe(false);

      for (const { on, run } of step.solution) {
        const result = shells[on]!.run(world, run);
        expect(result.output, run).not.toMatch(/^lab:|not simulated|not found/);
        world = result.world;
      }
      for (const check of states) expect(runCheck(world, check), `${step.title}: ${check.fail}`).toBe(true);
      for (const check of questions) {
        expect(runCheck(world, check, "a wrong answer")).toBe(false);
        for (const right of check.expect) expect(runCheck(world, check, ` ${right.toUpperCase()} `)).toBe(true);
      }
    }
  });

  test("follows the writing rules", () => {
    for (const step of lab.steps) {
      expect(words(step.text), step.title).toBeLessThanOrEqual(80);
      for (const check of step.checks) for (const { run } of step.solution) if (run !== "y") expect(check.fail).not.toContain(run);
    }
    const lesson = lessons[`../src/lessons/${id}.md`]!;
    expect(words(lesson.body)).toBeLessThanOrEqual(400);
    expect(lesson.quiz).toHaveLength(3);
    for (const q of lesson.quiz) expect(q.options).toContain(q.answer);
    expect(lesson.links.length).toBeGreaterThan(0);
  });
});

test("glossary words get a meaning once, but not inside code or headings", () => {
  const text = (value: string) => ({ type: "text", value });
  const tree = {
    type: "root",
    children: [
      { type: "element", tagName: "h2", children: [text("Zones")] },
      { type: "element", tagName: "p", children: [text("Two zones, one zone, a WWPN and a sandwich. "), { type: "element", tagName: "code", children: [text("alias")] }] },
    ],
  };
  markTerms()(tree);
  const marked = JSON.stringify(tree).match(/"tagName":"dfn".*?"value":"(.*?)"/g)!.map((m) => /"value":"(.*?)"$/.exec(m)![1]);
  expect(marked).toEqual(["zones", "WWPN"]);
});

test("the loader rejects a lab nobody could finish", () => {
  const raw = structuredClone(labs.find((l) => l.id === "first-zone")!) as unknown as RawLab;
  const world = {
    switches: [{ id: "fab-a", name: "SWA", domain: 1, wwn: "10:00:00:00:aa:00:01:00", ports: 2, defaultZone: "noaccess" as const }],
    hosts: [{ id: "h", name: "h", autoRescan: true, hbas: [{ wwpn: "00:50:56:00:00:01", port: "fab-a/9" }] }],
    arrays: [],
  };
  expect(() => parseLab({ ...raw, world })).toThrow(/8-byte WWN.*fab-a\/9 does not exist.*unknown (host|lun)/s);
});
