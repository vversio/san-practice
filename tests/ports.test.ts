import { expect, test } from "vitest";
import { compareLogs } from "../src/engine/log";
import { tracePaths } from "../src/engine/paths";
import { console, LAB2, lab2World } from "./world";

const row = (output: string, port: number) => output.split("\n").find((l) => l.trim().startsWith(`${port}:`))!.trim().split(/\s+/).slice(1);

test("porterrshow counts up only on ports with a device, and clearing restarts one port", () => {
  const world = lab2World();
  world.switches[0]!.ports[0] = { index: 0, enabled: true, counts: { crcErr: 214, encOut: 1240 }, growth: { crcErr: 4 } };
  world.switches[0]!.ports[4] = { index: 4, enabled: true, counts: { crcErr: 52 } };
  const c = console(world);
  const first = c.run("porterrshow");
  expect(row(first, 0)[3]).toBe("218");
  expect(row(first, 0)[8]).toBe("1.2k");
  expect(row(first, 0)).toHaveLength(19);
  expect(row(first, 1).every((n) => n === "0")).toBe(true);
  expect(c.run("portstatsclear 0", "portstatsclear 4", "porterrshow")).toMatchInlineSnapshot(`
    "    frames         enc  crc   crc  too  too  bad  enc disc link loss loss frjt fbsy c3timeout  pcs uncor
            tx     rx   in  err g_eof shrt long  eof  out   c3 fail sync  sig             tx   rx  err   err
     0:  41.0k  38.0k    0    4     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     1:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     2:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     3:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     4:  43.8k  41.6k    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     5:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     6:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0
     7:      0      0    0    0     0    0    0    0    0    0    0    0    0    0    0    0    0    0     0"
  `);
  expect(row(c.run("porterrshow"), 0)[3]).toBe("8");
  expect(row(c.run("porterrshow"), 4)[3]).toBe("0");
});

test("a port without light is offline, blocks the path, and keeps its name", () => {
  const world = lab2World();
  Object.assign(world.switches[0]!.ports[0]!, { dark: true, name: "esx01" });
  const c = console(world);
  expect(c.run("switchshow")).toMatch(/010000 +id +N8 +No_Light +FC\n/);
  expect(c.run("portshow 0")).toMatch(/^portName: esx01\nportState: 2 Offline\nportPhys: 4 No_Light\n/);
  expect(tracePaths(c.world, "esx01", "vmfs01")[0]!.blockedBy).toBe("link");
});

test("portdisable cuts the path, portenable brings it back, and bad port numbers are refused", () => {
  const c = console();
  c.run(...LAB2, "cfgenable PROD_A", "y");
  const block = () => tracePaths(c.world, "esx01", "vmfs01")[0]!.blockedBy;
  expect(c.run("portdisable 4")).toBe("");
  expect(block()).toBe("link");
  expect(c.run("portenable 4")).toBe("");
  expect(block()).toBeNull();
  for (const bad of ["portdisable", "portdisable 8", "portdisable x", "portshow 1 2"]) expect(c.run(bad)).toMatch(/^lab: use port/);
});

test("configupload saves only when every question is answered", () => {
  const c = console();
  expect(c.run("configupload", "")).toBe("");
  expect(c.run("")).toMatch(/server name is needed/);
  expect(c.run("configupload", "usb")).toMatch(/not one of the protocols/);
  c.run("configupload", "scp", "backup01");
  c.shell.cancel();
  expect(c.sw.backup).toBeUndefined();
  expect(c.run("configupload", "scp", "backup01", "me", "", "", "pw")).toBe("configUpload complete");
  expect(c.sw.backup).toBe("config.txt");
  expect(JSON.stringify(c.world)).not.toContain("pw");
});

test("comparing logs ignores order and lists what each side is missing", () => {
  expect(compareLogs({ before: "a\nb  \n\nc\n", after: "c\nb\nd\nd" })).toEqual({ before: "a", after: "d" });
});
