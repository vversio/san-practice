import type { World } from "./model";
import { refreshHosts } from "./paths";
import { isName } from "./zoning";

export type StorageError = "bad-name" | "bad-size" | "exists";
export type StorageResult = { ok: true; value: World } | { ok: false; error: StorageError };

/** Create a LUN that no host can use yet. */
export function createLun(world: World, arrayId: string, name: string, sizeGb: number): StorageResult {
  if (!isName(name)) return { ok: false, error: "bad-name" };
  if (!Number.isInteger(sizeGb) || sizeGb < 1 || sizeGb > 65536) return { ok: false, error: "bad-size" };
  if (world.arrays.some((a) => a.luns.some((l) => l.name === name))) return { ok: false, error: "exists" };
  const arrays = world.arrays.map((a) =>
    a.id === arrayId
      ? { ...a, luns: [...a.luns, { id: Math.max(-1, ...a.luns.map((l) => l.id)) + 1, name, sizeGb, mappedTo: [] }] }
      : a,
  );
  return { ok: true, value: { ...world, arrays } };
}

/** Let one host use a LUN, or stop it. */
export function setMapping(world: World, lunName: string, hostId: string, mapped: boolean): World {
  const arrays = world.arrays.map((a) => ({
    ...a,
    luns: a.luns.map((l) => {
      if (l.name !== lunName) return l;
      const others = l.mappedTo.filter((h) => h !== hostId);
      return { ...l, mappedTo: mapped ? [...others, hostId] : others };
    }),
  }));
  return refreshHosts({ ...world, arrays });
}
