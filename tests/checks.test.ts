import { expect, test } from "vitest";
import { runCheck, type Check } from "../src/engine/checks";
import { ARRAY, console, HOST, LAB2 } from "./world";

const fail = "";
const sw = { switch: "fab-a", fail };

test("state checks", () => {
  const c = console();
  const check = (extra: Record<string, unknown>) => runCheck(c.world, { ...sw, ...extra } as Check);
  c.run(...LAB2);
  expect(check({ type: "alias", name: "esx01_hba0", wwn: HOST })).toBe(true);
  expect(check({ type: "alias", name: "esx01_hba0", wwn: ARRAY })).toBe(false);
  expect(check({ type: "zone", name: "z_esx01_array01", members: ["array01_spa0", "esx01_hba0"] })).toBe(true);
  expect(check({ type: "zone", name: "z_esx01_array01", members: ["esx01_hba0"] })).toBe(false);
  expect(check({ type: "config", name: "PROD_A", includes: ["z_esx01_array01"] })).toBe(true);
  expect(check({ type: "config", name: "PROD_A", includes: ["z_other"] })).toBe(false);
  expect(check({ type: "config", name: "OTHER", includes: ["z_esx01_array01"] })).toBe(false);

  expect(check({ type: "saved", name: "PROD_A" })).toBe(false);
  c.run("cfgsave", "y");
  expect(check({ type: "saved", name: "PROD_A" })).toBe(true);
  expect(check({ type: "effective", name: "PROD_A" })).toBe(false);
  const sees = (minPaths: number) => check({ type: "hostSeesLun", host: "esx01", lun: "vmfs01", minPaths });
  expect(sees(1)).toBe(false);
  c.run("cfgenable PROD_A", "y");
  expect(check({ type: "effective", name: "PROD_A" })).toBe(true);
  expect(sees(1)).toBe(true);
  expect(sees(2)).toBe(false);
  c.run('alicreate "extra", "10:00:00:00:c9:00:00:09"');
  expect(check({ type: "saved", name: "PROD_A" })).toBe(false);

  expect(check({ type: "lunMapped", lun: "vmfs01", host: "esx01" })).toBe(true);
  expect(check({ type: "lunMapped", lun: "vmfs01", host: "esx02" })).toBe(false);
  expect(check({ type: "portEnabled", port: 4 })).toBe(true);
  expect(check({ type: "portEnabled", port: 40 })).toBe(false);
});
