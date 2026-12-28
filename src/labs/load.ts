import type { Check } from "../engine/checks";
import type { World, Zoning } from "../engine/model";
import { refreshHosts } from "../engine/paths";
import { activate, isWwn } from "../engine/zoning";

/** One thing to do in a solution: type a command, or use the Array tab or the planning sheet. */
export type Action = { on: string } & (
  | { run: string }
  | { createLun: { name: string; sizeGb: number } }
  | { mapLun: { lun: string; host: string } }
  | { plan: Zoning }
);

/** The id of the planning sheet in a lab's list of consoles. */
export const PLAN = "plan";

export interface Step {
  title: string;
  text: string;
  checks: Check[];
  hint: string;
  solution: Action[];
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
    defaultZone: "noaccess" | "allaccess"; zoning?: Zoning; effective?: string; // zoning that is already in place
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
  const inEffect = (sw: World["switches"][number], config?: string) => {
    if (config === undefined) return sw;
    const result = activate(sw, config);
    if (!result.ok) throw new Error(`${sw.id} cannot start with config ${config}: ${JSON.stringify(result.error)}`);
    return result.value;
  };
  return refreshHosts({
    switches: raw.switches.map(({ disabledPorts = [], ports, zoning = empty, effective, ...sw }) => inEffect({
      ...sw,
      ports: Array.from({ length: ports }, (_, index) => ({ index, enabled: !disabledPorts.includes(index) })),
      working: zoning,
      saved: zoning,
      effective: null,
    }, effective)),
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
  const actions = lab.steps.flatMap((s) => s.solution);
  const luns = new Set([
    ...arrays.flatMap((a) => a.luns.map((l) => l.name)),
    ...actions.flatMap((a) => ("createLun" in a ? [a.createLun.name] : [])),
  ]);
  const known = { switch: ids, host: ids, lun: luns };
  return [
    ...[...ends.map((e) => e.wwpn), ...switches.map((s) => s.wwn)]
      .filter((w) => !isWwn(w) || w !== w.toLowerCase())
      .map((w) => `"${w}" is not a lowercase 8-byte WWN`),
    ...cabled.filter((p) => !ports.has(p)).map((p) => `port ${p} does not exist`),
    ...cabled.filter((p, i) => cabled.indexOf(p) !== i).map((p) => `port ${p} has two cables`),
    ...[...lab.consoles, ...actions.map((a) => a.on)]
      .filter((c) => c !== PLAN && !ids.has(c))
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
