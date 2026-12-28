import { describe, expect, test } from "vitest";
import { fosCli } from "../src/cli/fos";
import { hostCli } from "../src/cli/host";
import { Shell } from "../src/cli/shell";
import { runCheck } from "../src/engine/checks";
import type { World } from "../src/engine/model";
import { emptyPlan, PARTS, type Plan } from "../src/engine/plan";
import { createLun, setMapping } from "../src/engine/storage";
import { labs } from "../src/labs";
import { markTerms } from "../src/ui/terms";
import { parseLab, type Action, type Lab, type RawLab } from "../src/labs/load";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const lessons = import.meta.glob<{ body: string; quiz: { options: string[]; answer: string }[]; links: unknown[] }>(
  "../src/lessons/*.md", { eager: true, import: "default" },
);

test("labs load in learning order", () => {
  expect(labs.map((l) => l.id)).toEqual(["start-here", "read-a-switch", "first-zone", "create-a-lun", "plan-zoning"]);
});

/** Do one thing from a solution, the way the screen would. */
function act(world: World, plan: Plan, shells: Record<string, Shell>, action: Action): { world: World; plan: Plan } {
  if ("createLun" in action) {
    const result = createLun(world, action.on, action.createLun.name, action.createLun.sizeGb);
    if (!result.ok) throw new Error(result.error);
    return { world: result.value, plan };
  }
  if ("mapLun" in action) return { world: setMapping(world, action.mapLun.lun, action.mapLun.host, true), plan };
  if ("plan" in action) {
    const next = { ...plan };
    for (const part of PARTS) {
      next[part] = [...plan[part], ...Object.entries(action.plan[part]).map(([name, m]) => ({ name, members: m.join("; ") }))];
    }
    return { world, plan: next };
  }
  const result = shells[action.on]!.run(world, action.run);
  expect(result.output, action.run).not.toMatch(/^lab:|not simulated|not found|No such file/);
  return { world: result.world, plan };
}

describe.each(labs.map((lab) => [lab.id, lab] as const))("lab %s", (id, lab: Lab) => {
  test("each step fails before its solution and passes after it", () => {
    let world = lab.world;
    let plan = emptyPlan();
    const isHost = (id: string) => lab.world.hosts.some((h) => h.id === id);
    const shells = Object.fromEntries(lab.consoles.map((c) => [c, new Shell(isHost(c) ? hostCli(c) : fosCli(c))]));
    for (const step of lab.steps) {
      const questions = step.checks.filter((c) => c.type === "answer");
      const states = step.checks.filter((c) => c.type !== "answer");
      // Every check must fail first, or it would prove nothing.
      for (const check of step.checks) expect(runCheck(world, check, "", plan), `${step.title}: ${check.fail}`).toBe(false);

      for (const action of step.solution) ({ world, plan } = act(world, plan, shells, action));
      for (const check of states) expect(runCheck(world, check, "", plan), `${step.title}: ${check.fail}`).toBe(true);
      for (const check of questions) {
        expect(runCheck(world, check, "a wrong answer")).toBe(false);
        for (const right of check.expect) expect(runCheck(world, check, ` ${right.toUpperCase()} `)).toBe(true);
      }
    }
  });

  test("follows the writing rules", () => {
    for (const step of lab.steps) {
      expect(words(step.text), step.title).toBeLessThanOrEqual(80);
      for (const check of step.checks) for (const a of step.solution) if ("run" in a && a.run !== "y") expect(check.fail).not.toContain(a.run);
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
