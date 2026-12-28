import type { Check } from "../engine/checks";
import type { World } from "../engine/model";
import { refreshHosts } from "../engine/paths";
import { isWwn } from "../engine/zoning";

export interface Step {
  title: string;
  text: string;
  checks: Check[];
  hint: string;
  solution: { on: string; run: string }[];
}

export interface Lab {
  id: string;
  title: string;
  track: string;
  difficulty: 1 | 2 | 3;
  minutes: number;
  mode: "guided" | "challenge";
  goal: string;
  consoles: string[];
  world: World;
  steps: Step[];
  learned: string[];
}

/** The world as a lab file writes it: shorter than the model. */
interface RawWorld {
  switches: {
    id: string; name: string; domain: number; wwn: string; ports: number; disabledPorts?: number[];
    defaultZone: "noaccess" | "allaccess";
  }[];
  hosts: { id: string; name: string; autoRescan: boolean; hbas: { wwpn: string; port: string | null }[] }[];
  arrays: World["arrays"];
}
type RawCheck = Check | { type: "answer"; question: string; expect: string | number | (string | number)[]; fail: string };
export type RawLab = Omit<Lab, "world" | "steps"> & {
  world: RawWorld;
  steps: (Omit<Step, "checks" | "solution"> & { checks: RawCheck[]; solution?: Step["solution"] })[];
};

function buildWorld(raw: RawWorld): World {
  const empty = { aliases: {}, zones: {}, configs: {} };
  return refreshHosts({
    switches: raw.switches.map(({ disabledPorts = [], ports, ...sw }) => ({
      ...sw,
      ports: Array.from({ length: ports }, (_, index) => ({ index, enabled: !disabledPorts.includes(index) })),
      working: empty,
      saved: empty,
      effective: null,
    })),
    hosts: raw.hosts.map((h) => ({ ...h, visibleLuns: [] })),
    arrays: raw.arrays,
  });
}

/** Mistakes in a lab file that would otherwise show up as a lab nobody can finish. */
function mistakes(lab: Lab): string[] {
  const { switches, hosts, arrays } = lab.world;
  const ends = [...hosts.flatMap((h) => h.hbas), ...arrays.flatMap((a) => a.ports)];
  const ports = new Set(switches.flatMap((s) => s.ports.map((p) => `${s.id}/${p.index}`)));
  const cabled = ends.flatMap((e) => (e.port === null ? [] : [e.port]));
  const ids = new Set([...switches, ...hosts, ...arrays].map((d) => d.id));
  const luns = new Set(arrays.flatMap((a) => a.luns.map((l) => l.name)));
  const known = { switch: ids, host: ids, lun: luns };
  return [
    ...[...ends.map((e) => e.wwpn), ...switches.map((s) => s.wwn)]
      .filter((w) => !isWwn(w) || w !== w.toLowerCase())
      .map((w) => `"${w}" is not a lowercase 8-byte WWN`),
    ...cabled.filter((p) => !ports.has(p)).map((p) => `port ${p} does not exist`),
    ...cabled.filter((p, i) => cabled.indexOf(p) !== i).map((p) => `port ${p} has two cables`),
    ...[...lab.consoles, ...lab.steps.flatMap((s) => s.solution.map((c) => c.on))]
      .filter((c) => !switches.some((s) => s.id === c))
      .map((c) => `console ${c} does not exist`),
    ...lab.steps.flatMap((s) =>
      s.checks.flatMap((c) =>
        (["switch", "host", "lun"] as const)
          .filter((key) => key in c && !known[key].has((c as Record<string, unknown>)[key] as string))
          .map((key) => `step "${s.title}" checks an unknown ${key}`),
      ),
    ),
    ...(lab.learned.length === 3 ? [] : ["learned needs three points"]),
  ];
}

export function parseLab(raw: RawLab): Lab {
  const lab: Lab = {
    ...raw,
    world: buildWorld(raw.world),
    steps: raw.steps.map((step) => ({
      ...step,
      solution: step.solution ?? [],
      checks: step.checks.map((c) => (c.type === "answer" ? { ...c, expect: [c.expect].flat().map(String) } : c)),
    })),
  };
  const found = mistakes(lab);
  if (found.length) throw new Error(`Lab ${lab.id}: ${found.join("; ")}`);
  return lab;
}
