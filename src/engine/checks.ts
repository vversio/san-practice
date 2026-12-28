import type { Switch, World } from "./model";
import { tracePaths } from "./paths";
import { emptyPlan, planMembers, planProblems, type Part, type Plan } from "./plan";
import { emptyLogs, type Logs } from "./log";
import { hasUnsavedEdits } from "./zoning";

export type Check = { fail: string } & (
  | { type: "alias"; switch: string; name: string; wwn: string }
  | { type: "zone"; switch: string; name: string; members: string[] } // exactly these members
  | { type: "config"; switch: string; name: string; includes: string[] }
  | { type: "effective"; switch: string; name: string }
  | { type: "saved"; switch: string; name: string } // the config is saved, and no edits are waiting
  | { type: "hostSeesLun"; host: string; lun: string; minPaths: number }
  | { type: "lunMapped"; lun: string; host: string }
  | { type: "portEnabled"; switch: string; port: number }
  | { type: "plan"; part: Part; expect: Record<string, string[]> } // these rows are in the sheet, and nothing in this part is wrong
  | { type: "backup"; switch: string } // its configuration was uploaded to a server
  | { type: "log"; file: keyof Logs; includes: string[] } // the recorded output has all of this
  | { type: "answer"; question: string; expect: string[] } // any one of these
);

const sameSet = (a: string[], b: string[]): boolean =>
  new Set([...a, ...b]).size === new Set(a).size && new Set(a).size === new Set(b).size;

const plain = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");

/** Grades the resulting state, never the commands that led to it. Only "answer", "plan" and "log" checks use the last three. */
export function runCheck(world: World, check: Check, answer = "", plan: Plan = emptyPlan(), logs: Logs = emptyLogs): boolean {
  const onSwitch = (test: (sw: Switch) => boolean): boolean =>
    "switch" in check && world.switches.some((s) => s.id === check.switch && test(s));

  switch (check.type) {
    case "alias":
      return onSwitch((s) => sameSet(s.working.aliases[check.name] ?? [], [check.wwn]));
    case "zone":
      return onSwitch((s) => sameSet(s.working.zones[check.name] ?? [], check.members));
    case "config":
      return onSwitch((s) => check.includes.every((z) => s.working.configs[check.name]?.includes(z)));
    case "effective":
      return onSwitch((s) => s.effective?.name === check.name);
    case "saved":
      return onSwitch((s) => Object.hasOwn(s.saved.configs, check.name) && !hasUnsavedEdits(s));
    case "hostSeesLun":
      return tracePaths(world, check.host, check.lun).filter((p) => p.blockedBy === null).length >= check.minPaths;
    case "lunMapped":
      return world.arrays.some((a) => a.luns.some((l) => l.name === check.lun && l.mappedTo.includes(check.host)));
    case "portEnabled":
      return onSwitch((s) => s.ports.some((p) => p.index === check.port && p.enabled));
    case "plan":
      return (
        planProblems(plan)[check.part].flat().length === 0 &&
        Object.entries(check.expect).every(([name, members]) =>
          plan[check.part].some((r) => r.name.trim() === name && sameSet(planMembers(r).map(plain), members.map(plain))),
        )
      );
    case "backup":
      return onSwitch((s) => s.backup !== undefined);
    case "log":
      return check.includes.every((text) => logs[check.file].includes(text));
    case "answer":
      return check.expect.some((e) => plain(e) === plain(answer));
  }
}

/** What a passed check proves, in a few words. */
export function describe(check: Check): string {
  switch (check.type) {
    case "alias":
      return `Alias ${check.name} points to the right WWPN.`;
    case "zone":
      return `Zone ${check.name} has the right members.`;
    case "config":
      return `Config ${check.name} includes ${check.includes.join(", ")}.`;
    case "effective":
      return `${check.name} is in effect.`;
    case "saved":
      return `${check.name} is saved.`;
    case "hostSeesLun":
      return `${check.host} can see ${check.lun}.`;
    case "lunMapped":
      return `${check.lun} is mapped to ${check.host}.`;
    case "portEnabled":
      return `Port ${check.port} is enabled.`;
    case "plan":
      return `The planned ${check.part} are right.`;
    case "backup":
      return "The switch configuration is saved on a server.";
    case "log":
      return `The ${check.file} log has everything it needs.`;
    case "answer":
      return `Correct: ${check.expect[0]}.`;
  }
}
