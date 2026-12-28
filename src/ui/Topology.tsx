import { useState } from "react";
import type { World } from "../engine/model";
import { loginsOn, tracePaths, type Block } from "../engine/paths";

const WORDS: Record<NonNullable<Block> | "ok", { short: string; long: string }> = {
  link: { short: "Blocked: no link", long: "One end has no cable, its switch port is disabled, or no light arrives from the device." },
  fabric: { short: "Blocked: different fabrics", long: "The two ends are on different switches that are not connected to each other." },
  zone: { short: "Blocked: not in the same active zone", long: "No zone in the active config holds both WWPNs, so the switch keeps the two devices apart." },
  mapping: { short: "Blocked: LUN not mapped", long: "The host can reach the array, but the array does not offer this LUN to it." },
  rescan: { short: "Blocked: host has not rescanned", long: "The LUN is ready, but the host has not looked for new disks since." },
  ok: { short: "Working", long: "The host can use this LUN over this path." },
};

const WIDTH = 400;
const ROW = 48;
const HOST = { x: 1, w: 104 };
const SWITCH = { x: 164, w: 72 };
const ARRAY = { x: 295, w: 104 };

export function Topology({ world }: { world: World }) {
  const [selected, setSelected] = useState("");
  const hbas = world.hosts.flatMap((h) => h.hbas.map((hba) => ({ ...hba, owner: h })));
  const targets = world.arrays.flatMap((a) => a.ports.map((p) => ({ ...p, owner: a })));
  const paths = world.hosts.flatMap((host) =>
    world.arrays.flatMap((array) =>
      array.luns.flatMap((lun) =>
        tracePaths(world, host.id, lun.name).map((p) => ({ ...p, host, array, lun, key: `${p.hba} ${p.arrayPort} ${lun.name}` })),
      ),
    ),
  );
  const path = paths.find((p) => p.key === selected) ?? paths[0];
  const words = path && WORDS[path.blockedBy ?? "ok"];

  const height = Math.max(hbas.length, targets.length, world.switches.length) * ROW;
  const middle = (i: number, count: number) => (height * (2 * i + 1)) / (2 * count);
  const online = new Set(world.switches.flatMap((s) => loginsOn(world, s.id).map((l) => l.wwpn)));

  /** One cable, from a device to its switch. */
  const cable = (end: { wwpn: string; port: string | null }, i: number, count: number, side: "host" | "array") => {
    const y = middle(i, count);
    const [switchId, port] = end.port?.split("/") ?? [];
    const at = world.switches.findIndex((s) => s.id === switchId);
    const half = height / (2 * world.switches.length) - 10;
    const center = middle(at, world.switches.length);
    const y2 = Math.max(center - half, Math.min(center + half, y));
    const [x1, x2] = side === "host" ? [HOST.x + HOST.w, SWITCH.x] : [ARRAY.x, SWITCH.x + SWITCH.w];
    const textX = (x1 + x2) / 2;
    const target = path?.array.ports.find((p) => p.name === path.arrayPort);
    const inPath = end.wwpn === (side === "host" ? path?.hba : target?.wwpn);
    const cross = inPath && path?.blockedBy ? crossAt(path.blockedBy, side, online.has(end.wwpn)) : null;
    const style = !inPath ? "" : path?.blockedBy ? " blocked" : " working";
    if (at < 0) return <text key={end.wwpn} x={textX} y={y + 4} textAnchor="middle">no cable</text>;
    return (
      <g key={end.wwpn}>
        <line className={`cable${style}`} x1={x1} y1={y} x2={x2} y2={y2} />
        <text x={textX} y={(y + y2) / 2 - 10} textAnchor="middle">port {port}</text>
        {cross !== null && <Cross x={x1 + (x2 - x1) * cross} y={y + (y2 - y) * cross} />}
      </g>
    );
  };

  /** One box per device, as tall as its ports. */
  const box = (device: { id: string; name: string }, rows: { owner: { id: string } }[], at: { x: number; w: number }) => {
    const mine = rows.flatMap((r, i) => (r.owner.id === device.id ? [middle(i, rows.length)] : []));
    const top = Math.min(...mine) - 16;
    const bottom = Math.max(...mine) + 16;
    return (
      <g key={device.id}>
        <rect className="device" x={at.x} y={top} width={at.w} height={bottom - top} rx="6" />
        <text className="device-name" x={at.x + at.w / 2} y={(top + bottom) / 2 + 5} textAnchor="middle">{device.name}</text>
      </g>
    );
  };

  return (
    <div className="topology-body">
      <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={path ? `${path.host.name} to ${path.array.name}. ${words!.short}` : "Topology"}>
        {hbas.map((h, i) => cable(h, i, hbas.length, "host"))}
        {targets.map((t, i) => cable(t, i, targets.length, "array"))}
        {world.hosts.map((h) => box(h, hbas, HOST))}
        {world.switches.map((s, i) => (
          <g key={s.id}>
            <rect className="device" x={SWITCH.x} y={middle(i, world.switches.length) - height / (2 * world.switches.length) + 4} width={SWITCH.w} height={height / world.switches.length - 8} rx="6" />
            <text className="device-name" x={SWITCH.x + SWITCH.w / 2} y={middle(i, world.switches.length) + 5} textAnchor="middle">{s.name}</text>
          </g>
        ))}
        {world.arrays.map((a) => box(a, targets, ARRAY))}
      </svg>
      {!path && <p>There are no LUNs yet, so there is no path to show.</p>}
      {path && words && (
        <div className="paths">
          <ul>
            {paths.map((p) => (
              <li key={p.key}>
                <button type="button" aria-pressed={p === path} onClick={() => setSelected(p.key)}>
                  <span className={`line-sample ${p.blockedBy ? "blocked" : "working"}`} aria-hidden="true" />
                  <span>{p.host.name} to {p.lun.name} through {p.arrayPort}</span>
                  <strong className={p.blockedBy ? "bad" : "ok"}>{p.blockedBy ? "Blocked" : "Working"}</strong>
                </button>
              </li>
            ))}
          </ul>
          <p><strong className={path.blockedBy ? "bad" : "ok"}>{words.short}.</strong> {words.long}</p>
        </div>
      )}
    </div>
  );
}

/** Where on a cable the path stops: 0 is the device end, 1 is the switch end, null is not on this cable. */
function crossAt(block: NonNullable<Block>, side: "host" | "array", isOnline: boolean): number | null {
  if (block === "link") return isOnline ? null : 0.5;
  if (block === "rescan") return side === "host" ? 0.15 : null;
  if (side === "host") return null;
  return block === "mapping" ? 0.15 : 0.85;
}

function Cross({ x, y }: { x: number; y: number }) {
  return <path className="cross" d={`M${x - 6} ${y - 6}l12 12m0 -12l-12 12`} />;
}
