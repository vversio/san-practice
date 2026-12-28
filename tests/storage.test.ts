import { expect, test } from "vitest";
import { hostCli } from "../src/cli/host";
import { Shell } from "../src/cli/shell";
import { emptyPlan, planProblems, type Plan } from "../src/engine/plan";
import { tracePaths } from "../src/engine/paths";
import { createLun, setMapping } from "../src/engine/storage";
import { ARRAY, console, HOST, LAB2, lab2World } from "./world";

/** Lab 2 finished, on a host that does not rescan by itself, with a second storage port in the zone. */
function start() {
  const world = lab2World();
  world.hosts[0]!.autoRescan = false;
  world.arrays[0]!.luns = [];
  world.arrays[0]!.ports.push({ name: "SPB0", wwpn: "50:00:00:00:aa:00:00:02", port: "fab-a/5" });
  const c = console(world);
  c.run(...LAB2, 'zonecreate "z2", "esx01_hba0; 50:00:00:00:aa:00:00:02"', "cfgadd PROD_A, z2", "cfgenable PROD_A", "y");
  return c.world;
}
const blocks = (world: ReturnType<typeof start>) => tracePaths(world, "esx01", "data01").map((p) => p.blockedBy);

test("a mapped LUN stays hidden until the host rescans", () => {
  const shell = new Shell(hostCli("esx01"));
  const created = createLun(start(), "array01", "data01", 50);
  if (!created.ok) throw new Error(created.error);
  expect(blocks(created.value)).toEqual(["mapping", "mapping"]);
  const mapped = setMapping(created.value, "data01", "esx01", true);
  expect(blocks(mapped)).toEqual(["rescan", "rescan"]);
  expect(shell.run(mapped, "lsblk").output).not.toContain("sdb");
  expect(shell.run(mapped, "multipath -ll").output).toBe("");

  const { world, output } = shell.run(mapped, "rescan-scsi-bus.sh");
  expect(output).toContain("NEW: Host: scsi1 Channel: 00 Id: 01 Lun: 00");
  expect(output).toContain("2 new or changed device(s) found.\n\t[1:0:0:0]\n\t[1:0:1:0]\n");
  expect(blocks(world)).toEqual([null, null]);
  expect(shell.run(world, "rescan-scsi-bus.sh").output).toContain("\n0 new or changed");
  expect(shell.run(world, "lsblk").output).toMatchInlineSnapshot(`
    "NAME     MAJ:MIN RM  SIZE RO TYPE  MOUNTPOINTS
    sda        8:0    0   40G  0 disk
    ├─sda1     8:1    0    1G  0 part  /boot
    └─sda2     8:2    0   39G  0 part  /
    sdb        8:16   0   50G  0 disk
    └─mpatha 253:0    0   50G  0 mpath
    sdc        8:32   0   50G  0 disk
    └─mpatha 253:0    0   50G  0 mpath"
  `);
  expect(shell.run(world, "multipath -ll").output).toMatchInlineSnapshot(`
    "mpatha (36000000050000000aa00000100000000) dm-0 LAB,DISK
    size=50G features='0' hwhandler='0' wp=rw
    \`-+- policy='service-time 0' prio=1 status=active
      |- 1:0:0:0 sdb 8:16 active ready running
      \`- 1:0:1:0 sdc 8:32 active ready running"
  `);
  expect(blocks(setMapping(world, "data01", "esx01", false))).toEqual(["mapping", "mapping"]);
});

test("createLun refuses bad names, bad sizes and repeats, and numbers LUNs in order", () => {
  const world = lab2World(); // already has LUN 0, vmfs01
  expect(createLun(world, "array01", "data 01", 50)).toEqual({ ok: false, error: "bad-name" });
  for (const size of [0, -1, 1.5, NaN]) expect(createLun(world, "array01", "d", size)).toEqual({ ok: false, error: "bad-size" });
  expect(createLun(world, "array01", "vmfs01", 50)).toEqual({ ok: false, error: "exists" });
  const result = createLun(world, "array01", "d", 50);
  expect(result.ok && result.value.arrays[0]!.luns[1]).toEqual({ id: 1, name: "d", sizeGb: 50, mappedTo: [] });
});

test("the host shows its WWPNs, and Linux commands are case sensitive", () => {
  const shell = new Shell(hostCli("esx01"));
  const run = (line: string) => shell.run(lab2World(), line).output;
  expect(run("cat /sys/class/fc_host/host*/port_name")).toBe(`0x${HOST.replaceAll(":", "")}`);
  expect(run("cat /sys/class/fc_host/host1/port_name")).toBe(`0x${HOST.replaceAll(":", "")}`);
  for (const n of [0, 2]) expect(run(`cat /sys/class/fc_host/host${n}/port_name`)).toContain("No such file");
  expect(run("LSBLK")).toBe("-bash: LSBLK: command not found");
  expect(run("fdisk -l")).toBe("fdisk is not simulated in this lab.");
});

test("the planning sheet flags bad WWPNs, unknown names and duplicates", () => {
  const row = (name: string, members: string) => ({ name, members });
  const good: Plan = {
    aliases: [row("h", HOST), row("a", ARRAY)],
    zones: [row("z", `h; a`), row("", "")],
    configs: [row("CFG", "z")],
  };
  const flags = (change: Partial<Plan>) => Object.values(planProblems({ ...good, ...change })).flat(2).join("\n");
  expect(flags({})).toBe("");
  expect(Object.values(planProblems(emptyPlan())).flat(2)).toEqual([]);
  expect(flags({ aliases: [row("h", "00:50:56:00:00:01"), row("a", ARRAY)] })).toContain("looks like a MAC address");
  expect(flags({ aliases: [row("h", HOST.slice(0, -1)), row("a", ARRAY)] })).toContain("is not a WWPN");
  expect(flags({ aliases: [row("h", HOST), row("a", HOST.toUpperCase())] })).toContain("listed twice");
  expect(flags({ zones: [row("z", "h; b")] })).toBe("Alias b is not in the plan.");
  expect(flags({ zones: [row("z", "h; h")] })).toContain("listed twice in this row");
  expect(flags({ zones: [row("z", "h; a"), row("h", "a")] })).toContain("The name h is used twice.");
  expect(flags({ configs: [row("CFG", "z; y")] })).toBe("Zone y is not in the plan.");
  expect(flags({ configs: [row("PROD-A", "z")] })).toContain("letters, digits and underscores");
});
