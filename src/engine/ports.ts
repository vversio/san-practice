import type { Switch, World } from "./model";
import { loginsOn, refreshHosts } from "./paths";

/** The counters a switch keeps for each port, in the order the error summary shows them. */
export const COUNTERS = [
  "tx", "rx", "encIn", "crcErr", "crcGoodEof", "tooShort", "tooLong", "badEof", "encOut", "discC3",
  "linkFail", "lossSync", "lossSig", "frjt", "fbsy", "timeoutTx", "timeoutRx", "pcsErr", "uncorErr",
] as const;
export type Counts = Partial<Record<(typeof COUNTERS)[number], number>>;

type Port = Switch["ports"][number];

function changePorts(world: World, switchId: string, change: (port: Port) => Port): World {
  return { ...world, switches: world.switches.map((s) => (s.id === switchId ? { ...s, ports: s.ports.map(change) } : s)) };
}

export function setPortEnabled(world: World, switchId: string, index: number, enabled: boolean): World {
  return refreshHosts(changePorts(world, switchId, (p) => (p.index === index ? { ...p, enabled } : p)));
}

export const clearCounters = (world: World, switchId: string, index: number): World =>
  changePorts(world, switchId, (p) => (p.index === index ? { ...p, counts: {} } : p));

/** Some time goes by: every port with a device moves frames, and a bad link collects more errors. */
export function passTraffic(world: World, switchId: string): World {
  const online = new Set(loginsOn(world, switchId).map((l) => l.index));
  return changePorts(world, switchId, (p) => {
    if (!online.has(p.index)) return p;
    const growth: Counts = { tx: 41000 + p.index * 700, rx: 38000 + p.index * 900, ...p.growth };
    const counts = { ...p.counts };
    for (const c of COUNTERS) if (growth[c]) counts[c] = (counts[c] ?? 0) + growth[c];
    return { ...p, counts };
  });
}
