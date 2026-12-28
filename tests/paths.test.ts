import { expect, test } from "vitest";
import type { World } from "../src/engine/model";
import { refreshHosts, rescanHost, tracePaths } from "../src/engine/paths";
import { ARRAY, HOST, lab2World } from "./world";

/** Lab 2 with everything working. */
function working(): World {
  const world = lab2World();
  world.switches[0]!.effective = { name: "PROD_A", zones: { z: [HOST, ARRAY] } };
  return refreshHosts(world);
}
const block = (world: World) => tracePaths(world, "esx01", "vmfs01").map((p) => p.blockedBy);

test("null: the path works", () => {
  expect(tracePaths(working(), "esx01", "vmfs01")).toEqual([{ hba: HOST, arrayPort: "SPA0", blockedBy: null }]);
});

test("link: no cable at either end", () => {
  const host = working();
  host.hosts[0]!.hbas[0]!.port = null;
  expect(block(host)).toEqual(["link"]);
  const array = working();
  array.arrays[0]!.ports[0]!.port = null;
  expect(block(array)).toEqual(["link"]);
});

test("link: the switch port is disabled at either end", () => {
  for (const index of [0, 4]) {
    const world = working();
    world.switches[0]!.ports[index]!.enabled = false;
    expect(block(world)).toEqual(["link"]);
  }
});

test("fabric: the two ends are on different switches", () => {
  const world = working();
  world.switches.push({ ...world.switches[0]!, id: "fab-b", name: "SWB" });
  world.arrays[0]!.ports[0]!.port = "fab-b/4";
  expect(block(world)).toEqual(["fabric"]);
});

test("zone: an effective config without a shared zone blocks, whatever the default zone says", () => {
  const world = working();
  world.switches[0]!.defaultZone = "allaccess";
  world.switches[0]!.effective = { name: "PROD_A", zones: { a: [HOST], b: [ARRAY] } };
  expect(block(world)).toEqual(["zone"]);
});

test("zone: with no effective config the default zone decides", () => {
  const world = working();
  world.switches[0]!.effective = null;
  expect(block(world)).toEqual(["zone"]);
  world.switches[0]!.defaultZone = "allaccess";
  expect(block(world)).toEqual([null]);
});

test("mapping: the LUN is not mapped to this host", () => {
  const world = working();
  world.arrays[0]!.luns[0]!.mappedTo = [];
  expect(block(world)).toEqual(["mapping"]);
});

test("rescan: a host without autoRescan must rescan to find a new LUN", () => {
  const world = lab2World();
  world.hosts[0]!.autoRescan = false;
  world.switches[0]!.effective = { name: "PROD_A", zones: { z: [HOST, ARRAY] } };
  const refreshed = refreshHosts(world);
  expect(block(refreshed)).toEqual(["rescan"]);
  expect(block(rescanHost(refreshed, "esx01"))).toEqual([null]);
});

test("a host forgets a LUN when its last path goes", () => {
  const world = working();
  world.hosts[0]!.autoRescan = false;
  world.switches[0]!.ports[0]!.enabled = false;
  expect(refreshHosts(world).hosts[0]!.visibleLuns).toEqual([]);
});

test("the first block wins, and every HBA and array port pair gets a result", () => {
  const world = working();
  world.hosts[0]!.hbas.push({ wwpn: "10:00:00:00:c9:00:00:02", port: null });
  world.arrays[0]!.ports.push({ name: "SPB0", wwpn: "50:00:00:00:aa:00:00:02", port: "fab-a/5" });
  world.arrays[0]!.luns[0]!.mappedTo = [];
  expect(block(world)).toEqual(["mapping", "zone", "link", "link"]);
});
