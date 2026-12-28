import type { Switch, Wwn, Zoning } from "./model";

export type ZoningError =
  | { kind: "bad-name"; name: string }
  | { kind: "bad-wwn"; value: string }
  | { kind: "port-member"; value: string }
  | { kind: "no-members"; name: string }
  | { kind: "exists"; name: string }
  | { kind: "not-found"; name: string }
  | { kind: "undefined-member"; member: string; parent: string };

export type Result<T> = { ok: true; value: T } | { ok: false; error: ZoningError };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: ZoningError): { ok: false; error: ZoningError } => ({ ok: false, error });

const NAME = /^[a-z][a-z0-9_]{0,63}$/i;
const WWN = /^([0-9a-f]{2}:){7}[0-9a-f]{2}$/i;
const PORT_MEMBER = /^\d+,\d+$/;

export const isWwn = (text: string): boolean => WWN.test(text);

export const isName = (text: string): boolean => NAME.test(text);

/** Aliases, zones and configs share one set of names. */
const nameTaken = (z: Zoning, name: string): boolean =>
  [z.aliases, z.zones, z.configs].some((group) => Object.hasOwn(group, name));

/** The first problem with a new object's name or members, if any. */
function problem(z: Zoning, name: string, members: string[], allow: "wwn" | "name" | "both"): ZoningError | null {
  if (!NAME.test(name)) return { kind: "bad-name", name };
  if (nameTaken(z, name)) return { kind: "exists", name };
  return memberProblem(name, members, allow);
}

function memberProblem(name: string, members: string[], allow: "wwn" | "name" | "both"): ZoningError | null {
  if (members.length === 0) return { kind: "no-members", name };
  for (const m of members) {
    if (allow !== "name" && isWwn(m)) continue;
    if (allow !== "name" && PORT_MEMBER.test(m)) return { kind: "port-member", value: m };
    if (allow === "wwn" || (allow === "both" && m.includes(":"))) return { kind: "bad-wwn", value: m };
    if (!NAME.test(m)) return { kind: "bad-name", name: m };
  }
  return null;
}

const lowerWwn = (m: string): string => (isWwn(m) ? m.toLowerCase() : m);

export function createAlias(sw: Switch, name: string, wwns: Wwn[]): Result<Switch> {
  const error = problem(sw.working, name, wwns, "wwn");
  if (error) return fail(error);
  const aliases = { ...sw.working.aliases, [name]: wwns.map(lowerWwn) };
  return ok({ ...sw, working: { ...sw.working, aliases } });
}

/** Members may name aliases that do not exist yet. Activating the config is what checks them. */
export function createZone(sw: Switch, name: string, members: string[]): Result<Switch> {
  const error = problem(sw.working, name, members, "both");
  if (error) return fail(error);
  const zones = { ...sw.working.zones, [name]: members.map(lowerWwn) };
  return ok({ ...sw, working: { ...sw.working, zones } });
}

export function createConfig(sw: Switch, name: string, zones: string[]): Result<Switch> {
  const error = problem(sw.working, name, zones, "name");
  if (error) return fail(error);
  const configs = { ...sw.working.configs, [name]: zones };
  return ok({ ...sw, working: { ...sw.working, configs } });
}

export function addToConfig(sw: Switch, name: string, zones: string[]): Result<Switch> {
  if (!Object.hasOwn(sw.working.configs, name)) return fail({ kind: "not-found", name });
  const error = memberProblem(name, zones, "name");
  if (error) return fail(error);
  const configs = { ...sw.working.configs, [name]: [...sw.working.configs[name]!, ...zones] };
  return ok({ ...sw, working: { ...sw.working, configs } });
}

/** Turn a config into zones of plain WWNs, or report the first undefined name. */
function resolve(z: Zoning, configName: string): Result<Record<string, Wwn[]>> {
  if (!Object.hasOwn(z.configs, configName)) return fail({ kind: "not-found", name: configName });
  const zones: Record<string, Wwn[]> = {};
  for (const zone of z.configs[configName]!) {
    if (!Object.hasOwn(z.zones, zone)) return fail({ kind: "undefined-member", member: zone, parent: configName });
    const wwns = new Set<Wwn>();
    for (const member of z.zones[zone]!) {
      if (isWwn(member)) wwns.add(member);
      else if (Object.hasOwn(z.aliases, member)) z.aliases[member]!.forEach((w) => wwns.add(w));
      else return fail({ kind: "undefined-member", member, parent: zone });
    }
    zones[zone] = [...wwns];
  }
  return ok(zones);
}

/**
 * Save the edits. This does not change what is in effect. The save is refused if the edits would leave
 * the active config invalid, because a switch reloads that config from its saved copy at power on.
 */
export function save(sw: Switch): Result<Switch> {
  if (sw.effective) {
    const check = resolve(sw.working, sw.effective.name);
    if (!check.ok) return check;
  }
  return ok({ ...sw, saved: sw.working });
}

/** Put a config into effect and save. On an error the previous effective config stays active. */
export function activate(sw: Switch, name: string): Result<Switch> {
  const zones = resolve(sw.working, name);
  if (!zones.ok) return zones;
  return ok({ ...sw, saved: sw.working, effective: { name, zones: zones.value } });
}

export const discardEdits = (sw: Switch): Switch => ({ ...sw, working: sw.saved });

export const hasUnsavedEdits = (sw: Switch): boolean => JSON.stringify(sw.working) !== JSON.stringify(sw.saved);
