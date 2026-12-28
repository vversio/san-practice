import type { World, Zoning } from "../src/engine/model";
import { fosCli } from "../src/cli/fos";
import { Shell } from "../src/cli/shell";

export const HOST = "10:00:00:00:c9:00:00:01";
export const ARRAY = "50:00:00:00:aa:00:00:01";
export const noZoning: Zoning = { aliases: {}, zones: {}, configs: {} };

/** The starting world of Lab 2. */
export function lab2World(): World {
  return {
    switches: [
      {
        id: "fab-a", name: "SWA", domain: 1, wwn: "10:00:00:00:aa:00:01:00", defaultZone: "noaccess",
        ports: Array.from({ length: 8 }, (_, index) => ({ index, enabled: true })),
        working: noZoning, saved: noZoning, effective: null,
      },
    ],
    hosts: [{ id: "esx01", name: "esx01", autoRescan: true, hbas: [{ wwpn: HOST, port: "fab-a/0" }], visibleLuns: [] }],
    arrays: [
      {
        id: "array01", name: "array01",
        ports: [{ name: "SPA0", wwpn: ARRAY, port: "fab-a/4" }],
        luns: [{ id: 0, name: "vmfs01", sizeGb: 100, mappedTo: ["esx01"] }],
      },
    ],
  };
}

/** A switch console that remembers its world. */
export function console(world = lab2World()) {
  const shell = new Shell(fosCli("fab-a"));
  return {
    shell,
    get world() { return world; },
    get sw() { return world.switches[0]!; },
    get prompt() { return shell.prompt(world); },
    run(...lines: string[]): string {
      let output = "";
      for (const line of lines) ({ world, output } = shell.run(world, line));
      return output;
    },
  };
}

export const LAB2 = [
  `alicreate "esx01_hba0", "${HOST}"`,
  `alicreate "array01_spa0", "${ARRAY}"`,
  'zonecreate "z_esx01_array01", "esx01_hba0; array01_spa0"',
  'cfgcreate "PROD_A", "z_esx01_array01"',
];
