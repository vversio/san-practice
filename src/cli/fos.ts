import type { Switch, World, Wwn, Zoning } from "../engine/model";
import { loginsOn, replaceSwitch } from "../engine/paths";
import {
  activate, addToConfig, createAlias, createConfig, createZone, discardEdits, hasUnsavedEdits, save,
  type Result, type ZoningError,
} from "../engine/zoning";
import { FOS_COMMAND_NAMES } from "./fos-names";
import type { Cli, Command, Reply } from "./shell";

// Output shapes follow the sources listed in NOTICES.md. Text that no source documents starts with "lab:",
// so the learner never mistakes it for something a real switch prints.
const lab = (text: string): Reply => ({ output: `lab: ${text}` });

function explain(error: ZoningError): string {
  switch (error.kind) {
    case "bad-name":
      return `"${error.name}" is not a valid name. Start with a letter, then use letters, digits and underscores, up to 64 characters.`;
    case "bad-wwn": {
      const mac = error.value.split(/[:-]/).length === 6 ? " This one has 6 bytes, so it looks like a MAC address." : "";
      return `"${error.value}" is not a WWN. A WWN is 8 bytes, written like 10:00:00:00:c9:00:00:01.${mac}`;
    }
    case "port-member":
      return `"${error.value}" is a domain,port member. This lab uses WWN members only.`;
    case "no-members":
      return `"${error.name}" needs at least one member.`;
    case "exists":
      return `"${error.name}" already exists. Aliases, zones and configs cannot share a name.`;
    case "not-found":
      return `config "${error.name}" is not defined.`;
    case "undefined-member":
      return `"${error.parent}" uses "${error.member}", which is not defined.`;
  }
}

const hex = (n: number): string => n.toString(16).padStart(2, "0");
const pid = (sw: Switch, port: number): string => `${hex(sw.domain)}${hex(port)}00`;

/** The lab stores no node names, so derive a stable one: 20:.. for a host port, last byte 00 for an array port. */
const nodeName = (wwpn: Wwn): Wwn => (wwpn.startsWith("10:") ? `20:${wwpn.slice(3)}` : `${wwpn.slice(0, -2)}00`);

function switchShow(world: World, sw: Switch): string {
  const logins = new Map(loginsOn(world, sw.id).map((l) => [l.index, l.wwpn]));
  const cabled = new Set([...world.hosts.flatMap((h) => h.hbas), ...world.arrays.flatMap((a) => a.ports)].map((d) => d.port));
  const header = [
    ["switchName", sw.name],
    ["switchType", "71.2"],
    ["switchState", "Online"],
    ["switchMode", "Native"],
    ["switchRole", "Principal"],
    ["switchDomain", String(sw.domain)],
    ["switchId", `fffc${hex(sw.domain)}`],
    ["switchWwn", sw.wwn],
    ["zoning", sw.effective ? `ON (${sw.effective.name})` : "OFF"],
    ["switchBeacon", "OFF"],
  ].map(([label, value]) => `${label}:`.padEnd(16) + value);

  const rows = sw.ports.map(({ index, enabled }) => {
    const wwpn = logins.get(index);
    const hasCable = cabled.has(`${sw.id}/${index}`);
    const state = wwpn ? "Online" : hasCable ? "No_Sync" : "No_Module";
    const proto = wwpn ? `FC  F-Port  ${wwpn}` : enabled ? "FC" : "FC  Disabled";
    return [
      String(index).padStart(5), String(index).padStart(4), ` ${pid(sw, index)} `,
      (hasCable ? "id" : "--").padEnd(5), "N8".padEnd(5), state.padEnd(9), proto,
    ].join(" ");
  });

  const columns = "Index Port Address  Media Speed State     Proto";
  return [...header, "", columns, "=".repeat(columns.length), ...rows].join("\n");
}

function nsShow(world: World, sw: Switch): string {
  const logins = loginsOn(world, sw.id);
  if (logins.length === 0) return "There is no entry in the Local Name Server";
  const entries = logins.flatMap(({ index, wwpn }) => [
    ` N    ${pid(sw, index)};      3;${wwpn};${nodeName(wwpn)}; na`,
    "    FC4s: FCP",
    `    Fabric Port Name: 20:${hex(index)}:${sw.wwn.slice(6)}`,
    `    Permanent Port Name: ${wwpn}`,
  ]);
  const count = `${logins.length} ${logins.length === 1 ? "entry" : "entries"}`;
  return [
    "{",
    ` Type ${"Pid".padEnd(7)} ${"COS".padEnd(5)} ${"PortName".padEnd(23)} ${"NodeName".padEnd(23)}  TTL(sec)`,
    ...entries,
    `The Local Name Server has ${count} }`,
  ].join("\n");
}

type Kind = "cfg" | "zone" | "alias";
const objects = (z: Zoning, kind: Kind) => ({ cfg: z.configs, zone: z.zones, alias: z.aliases })[kind];

function definedLines(z: Zoning, kind: Kind, matches: (name: string) => boolean): string[] {
  const group = objects(z, kind);
  return Object.keys(group)
    .filter(matches)
    .sort()
    .map((name) => ` ${kind}:\t${name}${kind === "zone" ? "\n\t\t" : "\t"}${group[name]!.join("; ")}`);
}

function showAll(sw: Switch, z: Zoning): string {
  const defined = (["cfg", "zone", "alias"] as const).flatMap((kind) => definedLines(z, kind, () => true));
  const effective = sw.effective
    ? [
        ` cfg:\t${sw.effective.name}`,
        ...Object.entries(sw.effective.zones)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .flatMap(([name, wwns]) => [` zone:\t${name}`, ...wwns.map((w) => `\t\t${w}`)]),
      ]
    : [" no configuration in effect"];
  return [
    "Defined configuration:",
    ...(defined.length ? defined : [" no configuration defined"]),
    "",
    "Effective configuration:",
    ...effective,
  ].join("\n");
}

/** Name patterns: ? is one character, * is any text, [a-f] is a range. Returns null for a malformed range. */
function pattern(text: string): RegExp | null {
  const source = text.replace(/\[[^\]]*\]|[^]/g, (part) => {
    if (part === "?") return ".";
    if (part === "*") return ".*";
    return part.length > 1 ? part : part.replace(/[\\^$.|+(){}[\]]/, "\\$&");
  });
  try {
    return new RegExp(`^${source}$`);
  } catch {
    return null;
  }
}

/** cfgshow, zoneshow and alishow: everything, or the defined objects that match a pattern. */
function show(sw: Switch, kind: Kind, args: string[]): Reply {
  const [text, mode = "0"] = args;
  if (args.length > 2 || !/^[01]$/.test(mode) || text?.startsWith("-")) {
    return lab(`use ${kind === "alias" ? "ali" : kind}show ["pattern"][, mode], where mode 1 shows the saved copy.`);
  }
  if (text === undefined) return { output: showAll(sw, sw.working) };
  const regex = pattern(text);
  const lines = regex ? definedLines(mode === "1" ? sw.saved : sw.working, kind, (n) => regex.test(n)) : [];
  return lines.length ? { output: lines.join("\n") } : lab(`no ${kind} matches "${text}".`);
}

const YES_NO = "(yes, y, no, n): [no] ";
const onNo = () => lab("cancelled. Nothing changed.");

export function fosCli(switchId: string): Cli {
  const find = (world: World): Switch => world.switches.find((s) => s.id === switchId)!;

  /** Apply an engine result: print the error, or put the changed switch back into the world. */
  const apply = (world: World, result: Result<Switch>, output = ""): Reply =>
    result.ok ? { world: replaceSwitch(world, result.value), output } : lab(explain(result.error));

  const edit = (
    name: string, summary: string, nameLabel: string,
    operation: (sw: Switch, name: string, members: string[]) => Result<Switch>,
  ): Command => ({
    summary,
    run(world, args) {
      if (args.length < 2) return lab(`use ${name} "${nameLabel}", "member; member"`);
      if (args.length > 2 && !args.some((a) => /^\d+$/.test(a))) return lab("separate members with semicolons, not commas.");
      if (args.length > 2) return lab("put the member list in quotation marks.");
      // The reference says spaces in names are ignored.
      const members = args[1]!.split(";").map((m) => m.replace(/\s/g, "")).filter(Boolean);
      return apply(world, operation(find(world), args[0]!.replace(/\s/g, ""), members));
    },
  });

  const noOptions = (name: string, summary: string, run: (world: World) => Reply): Command => ({
    summary,
    run: (world, args) => (args.length ? lab(`options for ${name} are not simulated.`) : run(world)),
  });

  const commands: Record<string, Command> = {
    switchshow: noOptions("switchshow", "Show switch and port status", (w) => ({ output: switchShow(w, find(w)) })),
    nsshow: noOptions("nsshow", "Show the devices logged in to this switch", (w) => ({ output: nsShow(w, find(w)) })),
    alicreate: edit("alicreate", "Create a zone alias", "aliName", createAlias),
    alishow: { summary: "Show zone aliases", run: (w, args) => show(find(w), "alias", args) },
    zonecreate: edit("zonecreate", "Create a zone", "zoneName", createZone),
    zoneshow: { summary: "Show zones", run: (w, args) => show(find(w), "zone", args) },
    cfgcreate: edit("cfgcreate", "Create a zone configuration", "cfgName", createConfig),
    cfgadd: edit("cfgadd", "Add zones to a zone configuration", "cfgName", addToConfig),
    cfgshow: { summary: "Show zone configurations", run: (w, args) => show(find(w), "cfg", args) },
    cfgsave: noOptions("cfgsave", "Save the defined configuration", (world) => {
      if (!hasUnsavedEdits(find(world))) return lab("there are no unsaved changes.");
      return {
        output: [
          "You are about to save the Defined zoning configuration. This",
          "action will only save the changes on Defined configuration.",
          "Any changes made on the Effective configuration will not",
          "take effect until it is re-enabled.",
        ].join("\n"),
        confirm: {
          question: `Do you want to save Defined zoning configuration only? ${YES_NO}`,
          onYes: (w) => apply(w, save(find(w)), "Updating flash ..."),
          onNo,
        },
      };
    }),
    cfgenable: {
      summary: "Save, and put a zone configuration into effect",
      run(_world, args) {
        if (args.length !== 1) return lab('use cfgenable "cfgName"');
        const name = args[0]!.replace(/\s/g, "");
        return {
          output: [
            "You are about to enable a new zoning configuration.",
            "This action will replace the old zoning configuration with the",
            "current configuration selected.",
          ].join("\n"),
          confirm: {
            question: `Do you want to enable '${name}' configuration ${YES_NO}`,
            onYes: (w) => apply(w, activate(find(w), name), `zone config "${name}" is in effect\nUpdating flash ...`),
            onNo,
          },
        };
      },
    },
    cfgtransabort: noOptions("cfgtransabort", "Discard unsaved zoning changes", (world) => {
      const sw = find(world);
      if (!hasUnsavedEdits(sw)) return lab("there are no unsaved changes.");
      return { world: replaceSwitch(world, discardEdits(sw)) };
    }),
    help: noOptions("help", "List the commands in this lab", () => ({
      output: Object.entries(commands).map(([name, c]) => `${name.padEnd(16)}${c.summary}`).join("\n"),
    })),
  };

  return {
    prompt: (world) => `${find(world).name}:admin> `,
    commands,
    unknown: (name) =>
      FOS_COMMAND_NAMES.has(name) ? `${name} is not simulated in this lab.` : `rbash: ${name}: command not found`,
  };
}
