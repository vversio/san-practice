import type { Host, Switch, World, Wwn } from "./model";

export type Block = "link" | "fabric" | "zone" | "mapping" | "rescan" | null;

export interface PathResult {
  hba: Wwn;
  arrayPort: string;
  blockedBy: Block; // the first thing that blocks the path, null when it works
}

/** The switch a cable leads to, or null when there is no cable the port is disabled, or no light arrives. */
function linkedSwitch(world: World, port: string | null): Switch | null {
  if (port === null) return null;
  const slash = port.lastIndexOf("/");
  const sw = world.switches.find((s) => s.id === port.slice(0, slash));
  const index = Number(port.slice(slash + 1));
  return sw?.ports.some((p) => p.index === index && p.enabled && !p.dark) ? sw : null;
}

function zonedTogether(sw: Switch, a: Wwn, b: Wwn): boolean {
  if (!sw.effective) return sw.defaultZone === "allaccess";
  return Object.values(sw.effective.zones).some((members) => members.includes(a) && members.includes(b));
}

/** One result per HBA and array port pair. Empty if the host or the LUN does not exist. */
export function tracePaths(world: World, hostId: string, lunName: string): PathResult[] {
  const host = world.hosts.find((h) => h.id === hostId);
  const array = world.arrays.find((a) => a.luns.some((l) => l.name === lunName));
  const lun = array?.luns.find((l) => l.name === lunName);
  if (!host || !array || !lun) return [];

  const blockedBy = (hba: Host["hbas"][number], target: (typeof array.ports)[number]): Block => {
    const hostSwitch = linkedSwitch(world, hba.port);
    const arraySwitch = linkedSwitch(world, target.port);
    if (!hostSwitch || !arraySwitch) return "link";
    if (hostSwitch.id !== arraySwitch.id) return "fabric";
    if (!zonedTogether(hostSwitch, hba.wwpn, target.wwpn)) return "zone";
    if (!lun.mappedTo.includes(host.id)) return "mapping";
    if (!host.visibleLuns.includes(lunName)) return "rescan";
    return null;
  };

  return host.hbas.flatMap((hba) =>
    array.ports.map((target) => ({ hba: hba.wwpn, arrayPort: target.name, blockedBy: blockedBy(hba, target) })),
  );
}

function reachableLuns(world: World, hostId: string): string[] {
  return world.arrays
    .flatMap((a) => a.luns.map((l) => l.name))
    .filter((lun) => tracePaths(world, hostId, lun).some((p) => p.blockedBy === null || p.blockedBy === "rescan"));
}

/** The host looks for its LUNs again. */
export function rescanHost(world: World, hostId: string): World {
  const visibleLuns = reachableLuns(world, hostId);
  return { ...world, hosts: world.hosts.map((h) => (h.id === hostId ? { ...h, visibleLuns } : h)) };
}

/**
 * Call after any change to the fabric or the arrays. A host forgets a LUN when its last path goes,
 * and finds new LUNs by itself only when autoRescan is set.
 */
export function refreshHosts(world: World): World {
  const hosts = world.hosts.map((h) => {
    const reachable = reachableLuns(world, h.id);
    return { ...h, visibleLuns: h.autoRescan ? reachable : h.visibleLuns.filter((l) => reachable.includes(l)) };
  });
  return { ...world, hosts };
}

/** Put a changed switch back into the world. */
export function replaceSwitch(world: World, sw: Switch): World {
  return refreshHosts({ ...world, switches: world.switches.map((s) => (s.id === sw.id ? sw : s)) });
}

/** Devices whose link to this switch is up, in port order. */
export function loginsOn(world: World, switchId: string): { index: number; wwpn: Wwn }[] {
  return [...world.hosts.flatMap((h) => h.hbas), ...world.arrays.flatMap((a) => a.ports)]
    .filter((d) => linkedSwitch(world, d.port)?.id === switchId)
    .map((d) => ({ index: Number(d.port!.slice(d.port!.lastIndexOf("/") + 1)), wwpn: d.wwpn }))
    .sort((a, b) => a.index - b.index);
}
