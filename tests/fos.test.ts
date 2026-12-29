import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { tracePaths } from "../src/engine/paths";
import { ARRAY, console, HOST, LAB2, lab2World, noZoning } from "./world";

const seesLun = (c: ReturnType<typeof console>) =>
  tracePaths(c.world, "esx01", "vmfs01").some((p) => p.blockedBy === null);

test("Lab 2: the host sees the LUN only after cfgenable is confirmed", () => {
  const c = console();
  for (const line of LAB2) {
    expect(c.run(line)).toBe("");
    expect(seesLun(c)).toBe(false);
  }
  expect(c.run('cfgenable "PROD_A"')).toBe(
    "You are about to enable a new zoning configuration.\n" +
      "This action will replace the old zoning configuration with the\n" +
      "current configuration selected.",
  );
  expect(c.prompt).toBe("Do you want to enable 'PROD_A' configuration (yes, y, no, n): [no] ");
  expect(seesLun(c)).toBe(false);
  expect(c.run("y")).toBe('zone config "PROD_A" is in effect\nUpdating flash ...');
  expect(seesLun(c)).toBe(true);
  expect(c.prompt).toBe("SWA:admin> ");
});

test("create commands change the working copy only", () => {
  const c = console();
  c.run(...LAB2);
  expect(c.sw.working).toEqual({
    aliases: { esx01_hba0: [HOST], array01_spa0: [ARRAY] },
    zones: { z_esx01_array01: ["esx01_hba0", "array01_spa0"] },
    configs: { PROD_A: ["z_esx01_array01"] },
  });
  expect(c.sw.saved).toEqual(noZoning);
  expect(c.sw.effective).toBeNull();
});

test("cfgsave saves after a yes, and does not change what is in effect", () => {
  const c = console();
  c.run(...LAB2, "cfgsave");
  expect(c.prompt).toBe("Do you want to save Defined zoning configuration only? (yes, y, no, n): [no] ");
  c.run("");
  expect(c.prompt).toBe("SWA:admin> "); // Enter alone means no, so the question is gone
  expect(c.sw.saved).toEqual(noZoning);
  c.run("cfgsave", "yes");
  expect(c.sw.saved).toEqual(c.sw.working);
  expect(c.sw.effective).toBeNull();
  expect(seesLun(c)).toBe(false);
});

test("cfgenable defaults to no, asks again on other input, and Ctrl+C cancels it", () => {
  const c = console();
  c.run(...LAB2, 'cfgenable "PROD_A"', "");
  expect(c.prompt).toBe("SWA:admin> ");
  expect(c.sw.effective).toBeNull();
  c.run('cfgenable "PROD_A"', "maybe");
  expect(c.prompt).toContain("Do you want to enable");
  c.shell.cancel();
  expect(c.prompt).toBe("SWA:admin> ");
  expect(c.sw.effective).toBeNull();
});

test("cfgenable resolves aliases to WWNs, removes duplicates and saves", () => {
  const c = console();
  c.run(...LAB2, `zonecreate z2, "esx01_hba0; ${HOST.toUpperCase()}"`, "cfgadd PROD_A, z2", "cfgenable PROD_A", "y");
  expect(c.sw.effective).toEqual({ name: "PROD_A", zones: { z_esx01_array01: [HOST, ARRAY], z2: [HOST] } });
  expect(c.sw.saved).toEqual(c.sw.working);
});

test("cfgenable refuses an undefined zone, alias or config, and keeps the old config active", () => {
  const c = console();
  c.run(...LAB2, "cfgenable PROD_A", "y");
  const before = c.sw.effective;
  c.run('cfgcreate "NO_ZONE", "z_missing"', 'zonecreate "z_typo", "esx01_hba0; aray01_spa0"', 'cfgcreate "NO_ALIAS", "z_typo"');
  const saved = c.sw.saved;
  expect(c.run("cfgenable NO_ZONE", "y")).toContain('"NO_ZONE" uses "z_missing", which is not defined');
  expect(c.run("cfgenable NO_ALIAS", "y")).toContain('"z_typo" uses "aray01_spa0", which is not defined');
  expect(c.run("cfgenable NOPE", "y")).toContain('"NOPE" is not defined');
  expect(c.sw.effective).toBe(before);
  expect(c.sw.saved).toBe(saved);
  expect(seesLun(c)).toBe(true);
});

test("a changed alias takes effect only at the next cfgenable", () => {
  const start = console();
  start.run(...LAB2, "cfgenable PROD_A", "y");
  // aliadd and aliremove arrive in Phase 4, so change the definition directly.
  const moved = "50:00:00:00:aa:00:00:99";
  const sw = start.sw;
  const working = { ...sw.working, aliases: { ...sw.working.aliases, array01_spa0: [moved] } };
  const c = console({ ...start.world, switches: [{ ...sw, working }] });
  c.run("cfgsave", "y");
  expect(c.sw.saved.aliases.array01_spa0).toEqual([moved]);
  expect(c.sw.effective!.zones.z_esx01_array01).toEqual([HOST, ARRAY]);
  expect(seesLun(c)).toBe(true);
  c.run("cfgenable PROD_A", "y");
  expect(c.sw.effective!.zones.z_esx01_array01).toEqual([HOST, moved]);
  expect(seesLun(c)).toBe(false);
});

test("cfgsave refuses edits that would break the active config", () => {
  const c = console();
  c.run(...LAB2, "cfgenable PROD_A", "y", "cfgadd PROD_A, z_missing", "cfgsave");
  expect(c.run("y")).toContain('"z_missing", which is not defined');
  expect(c.sw.saved.configs.PROD_A).toEqual(["z_esx01_array01"]);
});

test("cfgtransabort discards unsaved edits and keeps saved ones", () => {
  const c = console();
  c.run(LAB2[0]!, "cfgsave", "y", LAB2[1]!, "cfgtransabort");
  expect(Object.keys(c.sw.working.aliases)).toEqual(["esx01_hba0"]);
});

test("quotes are optional and members are separated by semicolons", () => {
  const quoted = console();
  quoted.run(...LAB2);
  for (const lines of [
    LAB2.map((l) => l.replaceAll('"', "")),
    LAB2.map((l) => l.replaceAll('"', "").replace(",", "").replace("; ", " ;")),
    LAB2.map((l) => l.replace("; ", ";").replace(", ", ",")),
  ]) {
    const c = console();
    c.run(...lines);
    expect(c.sw.working).toEqual(quoted.sw.working);
  }
  const c = console();
  expect(c.run('zonecreate "z", "a", "b"')).toContain("semicolons, not commas");
  expect(c.run('zonecreate "z", "a')).toContain("quotation mark is not closed");
  expect(c.sw.working).toEqual(noZoning);
});

test("a WWN must be 8 bytes, and a MAC address is named as such", () => {
  const c = console();
  expect(c.run('alicreate "a", "00:50:56:00:00:01"')).toContain("MAC address");
  expect(c.run('zonecreate "z", "00:50:56:00:00:01"')).toContain("MAC address");
  for (const bad of ["10:00:00:00:c9:00:00", `${HOST}:01`, "10:00:00:00:c9:00:00:0g", "esx01"]) {
    expect(c.run(`alicreate "a", "${bad}"`)).toContain("is not a WWN");
  }
  expect(c.sw.working).toEqual(noZoning);
  c.run(`alicreate "a", "${HOST.toUpperCase()}"`);
  expect(c.sw.working.aliases).toEqual({ a: [HOST] });
});

test("names must be valid and unique across aliases, zones and configs", () => {
  const c = console();
  c.run(...LAB2);
  const before = c.sw.working;
  expect(c.run('zonecreate "esx01_hba0", "array01_spa0"')).toContain("already exists");
  expect(c.run('cfgcreate "PROD-A", "z_esx01_array01"')).toContain("not a valid name");
  expect(c.run(`alicreate "1st", "${HOST}"`)).toContain("not a valid name");
  expect(c.run('cfgcreate "EMPTY", ""')).toContain("at least one member");
  expect(c.run('cfgadd "NOPE", "z_esx01_array01"')).toContain("not defined");
  expect(c.run('alicreate "p", "1,4"')).toContain("domain,port");
  expect(c.sw.working).toBe(before);
  expect(c.run(`alicreate constructor, ${HOST}`)).toBe("");
});

test("cfgshow", () => {
  const c = console();
  expect(c.run("cfgshow")).toBe(
    "Defined configuration:\n no configuration defined\n\nEffective configuration:\n no configuration in effect",
  );
  c.run(...LAB2, "cfgenable PROD_A", "y");
  expect(c.run("cfgshow")).toMatchInlineSnapshot(`
    "Defined configuration:
     cfg:	PROD_A	z_esx01_array01
     zone:	z_esx01_array01
    		esx01_hba0; array01_spa0
     alias:	array01_spa0	50:00:00:00:aa:00:00:01
     alias:	esx01_hba0	10:00:00:00:c9:00:00:01

    Effective configuration:
     cfg:	PROD_A
     zone:	z_esx01_array01
    		10:00:00:00:c9:00:00:01
    		50:00:00:00:aa:00:00:01"
  `);
});

test("cfgshow matches the san-conv sample, apart from spacing and order", () => {
  const read = (name: string) => readFileSync(new URL(`../third_party/san-conv/${name}`, import.meta.url), "utf8");
  const blocks = (text: string) =>
    text.split(/^ (?=cfg:|zone:|alias:)/m).slice(1).map((b) => b.trim().replace(/\s+/g, " ")).sort();
  const c = console();
  for (const line of read("cli_basic.cfg").trim().split(/\r?\n/)) expect(c.run(line)).toBe("");
  c.run(
    'alicreate "host_02", "10:00:00:00:c9:ab:cd:ee"', 'alicreate "storage_02", "50:05:07:61:01:23:45:68"',
    'zonecreate "fabric_zone2", "host_02; storage_02"', 'cfgadd "Production_cfg", "fabric_zone2"',
  );
  const defined = c.run("cfgshow").split("\n\nEffective")[0]!;
  expect(blocks(defined)).toEqual(blocks(read("cfgshow_basic.cfg")));
});

test("show commands take a pattern, and mode 1 shows the saved copy", () => {
  const c = console();
  c.run(...LAB2);
  expect(c.run('alishow "esx*"')).toBe(` alias:\tesx01_hba0\t${HOST}`);
  expect(c.run('zoneshow "z_esx0[0-9]_*"')).toBe(" zone:\tz_esx01_array01\n\t\tesx01_hba0; array01_spa0");
  expect(c.run('cfgshow "PROD_?"')).toBe(" cfg:\tPROD_A\tz_esx01_array01");
  expect(c.run('cfgshow "PROD_A", 1')).toContain("no cfg matches");
  expect(c.run('cfgshow "[z-a]"')).toContain("no cfg matches");
  expect(c.run("zoneshow")).toBe(c.run("cfgshow"));
});

test("switchshow", () => {
  const world = lab2World();
  world.switches[0]!.ports[4]!.enabled = false;
  world.switches[0]!.ports[5]!.enabled = false;
  expect(console(world).run("switchshow")).toMatchInlineSnapshot(`
    "switchName:     SWA
    switchType:     71.2
    switchState:    Online
    switchMode:     Native
    switchRole:     Principal
    switchDomain:   1
    switchId:       fffc01
    switchWwn:      10:00:00:00:aa:00:01:00
    zoning:         OFF
    switchBeacon:   OFF

    Index Port Address  Media Speed State     Proto
    ===============================================
        0    0  010000  id    N8    Online    FC  F-Port  10:00:00:00:c9:00:00:01
        1    1  010100  --    N8    No_Module FC
        2    2  010200  --    N8    No_Module FC
        3    3  010300  --    N8    No_Module FC
        4    4  010400  id    N8    No_Sync   FC  Disabled
        5    5  010500  --    N8    No_Module FC  Disabled
        6    6  010600  --    N8    No_Module FC
        7    7  010700  --    N8    No_Module FC"
  `);
  const c = console();
  c.run(...LAB2, "cfgenable PROD_A", "y");
  expect(c.run("SwitchShow")).toContain("zoning:         ON (PROD_A)");
});

test("nsshow lists only devices that are logged in", () => {
  const c = console();
  expect(c.run("nsshow")).toMatchInlineSnapshot(`
    "{
     Type Pid     COS   PortName                NodeName                 TTL(sec)
     N    010000;      3;10:00:00:00:c9:00:00:01;20:00:00:00:c9:00:00:01; na
        FC4s: FCP
        Fabric Port Name: 20:00:00:00:aa:00:01:00
        Permanent Port Name: 10:00:00:00:c9:00:00:01
     N    010400;      3;50:00:00:00:aa:00:00:01;50:00:00:00:aa:00:00:00; na
        FC4s: FCP
        Fabric Port Name: 20:04:00:00:aa:00:01:00
        Permanent Port Name: 50:00:00:00:aa:00:00:01
    The Local Name Server has 2 entries }"
  `);
  const world = lab2World();
  world.hosts[0]!.hbas[0]!.port = null;
  world.arrays[0]!.ports[0]!.port = null;
  expect(console(world).run("nsshow")).toBe("There is no entry in the Local Name Server");
});

test("unknown and unsimulated commands get different answers", () => {
  const c = console();
  expect(c.run("sfpShow")).toBe("sfpshow is not simulated in this lab.");
  expect(c.run("cfgdisable")).toBe("cfgdisable is not simulated in this lab.");
  expect(c.run("zonecraete a, b")).toBe("rbash: zonecraete: command not found");
  expect(c.run("constructor")).toBe("rbash: constructor: command not found");
  expect(c.run("  ")).toBe("");
});

test("help, history and completion", () => {
  const c = console();
  const names = "switchshow nsshow porterrshow portshow portstatsclear portenable portdisable configupload alicreate alishow zonecreate zoneshow cfgcreate cfgadd cfgshow cfgsave cfgenable cfgtransabort help";
  expect(c.run("help").split("\n").map((l) => l.split(" ")[0])).toEqual(names.split(" "));
  expect(c.shell.complete("CFGS")).toEqual(["cfgsave", "cfgshow"]);
  c.run("nsshow", "cfgenable X", "n");
  expect(c.shell.previous()).toBe("cfgenable X");
  expect(c.shell.previous()).toBe("nsshow");
  expect(c.shell.next()).toBe("cfgenable X");
  expect(c.shell.next()).toBe("");
});

test("a pattern full of stars cannot freeze the page", () => {
  const c = console();
  c.run(`alicreate "${"a".repeat(64)}", "10:00:00:00:c9:00:00:01"`);
  const start = performance.now();
  expect(c.run(`alishow "${"*".repeat(40)}x"`)).toMatch(/^lab: no alias matches/);
  expect(c.run(`alishow "a${"*".repeat(40)}"`)).toContain("aaaa");
  expect(performance.now() - start).toBeLessThan(500);
});
