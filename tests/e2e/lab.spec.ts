import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

const HOST = "10:00:00:00:c9:00:00:01";
const ARRAY = "50:00:00:00:aa:00:00:01";
const STEP1 = [`alicreate "esx01_hba0", "${HOST}"`, `alicreate "array01_spa0", "${ARRAY}"`];
const STEP2 = ['zonecreate "z_esx01_array01", "esx01_hba0; array01_spa0"', 'cfgcreate "PROD_A", "z_esx01_array01"'];
const STEP3 = ['cfgenable "PROD_A"', "y"];

const screen = (page: Page) => page.locator(".xterm-rows");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function type(page: Page, lines: string[]) {
  await page.locator(".xterm-helper-textarea").focus();
  for (const line of lines) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
}

test("Lab 2 from start to finish, with a wrong attempt", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Continue", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: /Zone a host to its storage/ }).click();
  await expect(page.getByRole("heading", { name: "Name the two devices" })).toBeVisible();

  // The host and array WWPNs swapped by mistake.
  await type(page, [`alicreate "esx01_hba0", "${ARRAY}"`]);
  await button(page, "Check").click();
  await expect(page.locator(".results .bad")).toHaveCount(2);
  await expect(page.locator(".results")).toContainText("Look at port 0 again");
  await expect(screen(page)).toContainText("alicreate"); // nothing typed is lost
  await expect(button(page, "Check")).toBeVisible();

  await type(page, ["cfgtransabort", ...STEP1]);
  await button(page, "Check").click();
  await expect(page.locator(".results .ok")).toHaveCount(2);
  await button(page, "Next step").click();
  await type(page, STEP2);
  await button(page, "Check").click();
  await button(page, "Next step").click();

  const topology = page.getByRole("region", { name: "Topology" });
  await expect(topology).toContainText("Blocked: not in the same active zone");
  await type(page, STEP3);
  await expect(topology).toContainText("The host can use this LUN");
  await button(page, "Check").click();
  await button(page, "Finish lab").click();
  await expect(page.getByRole("heading", { name: "Lab finished" })).toBeFocused();
  await expect(page.locator(".guide li").filter({ hasText: "Enabling it does" })).toBeVisible();
  await button(page, "Copy as notes").click();
  const notes = await page.evaluate(() => navigator.clipboard.readText());
  expect(notes).toContain('cfgenable "PROD_A"');
  expect(notes).not.toMatch(/^\s*y$/m); // answers are not commands

  await page.getByRole("link", { name: "Labs", exact: true }).click();
  await expect(page.getByRole("link", { name: /Zone a host/ })).toContainText("Done");
});

test("a reload restores the step, the world and the history", async ({ page }) => {
  await page.goto("/lab/first-zone");
  await type(page, STEP1);
  await button(page, "Check").click();
  await button(page, "Next step").click();
  await type(page, STEP2.slice(0, 1));
  await page.reload();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Put them in one zone" })).toBeVisible();
  await type(page, ['zoneshow "*"']);
  await expect(screen(page)).toContainText("esx01_hba0; array01_spa0");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(screen(page)).toContainText('SWA:admin> zonecreate "z_esx01_array01"');

  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Continue/ })).toContainText("Step 2 of 3");

  // Reset asks first, then restores the starting world.
  await page.getByRole("link", { name: /^Continue/ }).click();
  await button(page, "Reset lab").click();
  await button(page, "Keep my work").click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await button(page, "Reset lab").click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset lab" }).click();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await type(page, ["cfgshow"]);
  await expect(screen(page)).toContainText("no configuration defined");
});

test("Lab 2 by keyboard only", async ({ page }) => {
  await page.goto("/");
  /** Press Tab until the focused element matches, and check that focus can be seen there. */
  const tabTo = async (selector: string) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate((s) => document.activeElement?.matches(s), selector)) return;
    }
    throw new Error(`Tab never reached ${selector}`);
  };
  const lines = async (commands: string[]) => {
    await tabTo(".xterm-helper-textarea");
    for (const c of commands) {
      await page.keyboard.type(c);
      await page.keyboard.press("Enter");
    }
    await page.keyboard.press("Tab"); // completes commands, so it must stay in the terminal
    expect(await page.evaluate(() => document.activeElement?.className)).toContain("xterm-helper-textarea");
    await page.keyboard.press("Control+Shift+ArrowLeft");
    await expect(page.locator(".guide h2:visible")).toBeFocused();
  };
  const primary = async () => {
    await tabTo("button.primary");
    await page.keyboard.press("Enter");
  };

  await tabTo('a[href="/lab/first-zone"]');
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page.locator(".xterm-helper-textarea")).toBeAttached();
  for (const commands of [STEP1, STEP2, STEP3]) {
    await lines(commands);
    await primary(); // Check
    await expect(page.locator(".results .bad")).toHaveCount(0);
    await page.keyboard.press("Enter"); // the same button is now Next step or Finish lab
    await expect(page.locator(".guide h2:visible")).toBeFocused();
  }
  await expect(page.getByRole("heading", { name: "Lab finished" })).toBeVisible();
});

test("the divider moves with the arrow keys and the solution asks first", async ({ page }) => {
  await page.goto("/lab/first-zone");
  const divider = page.getByRole("separator");
  const guide = page.getByRole("region", { name: "Guide" });
  const width = async () => (await guide.boundingBox())!.width;
  const before = await width();
  await divider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "40");
  expect(await width()).toBeGreaterThan(before);
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
  expect(await width()).toBe(320);

  await page.getByText("Solution", { exact: true }).click();
  await button(page, "Keep trying").click();
  await expect(page.locator(".command").first()).toBeHidden();
  await button(page, "Check").click();
  await page.getByText("Solution", { exact: true }).click();
  await expect(page.locator(".command").first()).toBeVisible();
  await page.locator(".command .copy").first().click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(STEP1[0]);
  await expect(screen(page)).not.toContainText("alicreate"); // copying never runs a command
});

test("a beginner can read the lesson first and look up a word", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Your first switch commands/ }).click();
  await page.getByRole("link", { name: "the lesson for this lab" }).click();
  await expect(page.getByRole("heading", { name: "From NAS to SAN" })).toBeVisible();
  await expect(page.getByRole("img", { name: /With a NAS/ })).toBeVisible();
  await page.getByRole("link", { name: /^Go to the lab/ }).click();

  const word = page.locator(".guide").getByRole("button", { name: "terminal", exact: true });
  const meaning = page.getByText("A window where you type commands");
  await expect(meaning).toBeHidden();
  await word.focus();
  await page.keyboard.press("Enter");
  await expect(meaning).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(meaning).toBeHidden();
  await expect(word).toBeFocused();
});

/** One line on a named console. */
async function on(page: Page, tab: string, lines: string[]) {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  const panel = page.locator(".console:visible");
  await panel.locator(".xterm-helper-textarea").focus();
  for (const line of lines) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
  return panel.locator(".xterm-rows");
}

test("Lab 3: create a LUN, map it, and see it only after a rescan", async ({ page }) => {
  await page.goto("/lab/create-a-lun");
  await expect(await on(page, "db01", ["lsblk"])).toContainText("sda2");
  await page.getByLabel("How many disks").fill("1");
  await button(page, "Check").click();
  await button(page, "Next step").click();
  await on(page, "db01", ["cat /sys/class/fc_host/host*/port_name"]);
  await page.getByLabel("last four characters").fill("0301");
  await button(page, "Check").click();
  await button(page, "Next step").click();

  await page.getByRole("tab", { name: "array01" }).click();
  await page.getByLabel("Name", { exact: true }).fill("data 01");
  await page.getByLabel("Size in GB").fill("50");
  await button(page, "Create LUN").click();
  await expect(page.getByText("Start the name with a letter")).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("data01");
  await page.keyboard.press("Enter");
  await page.getByLabel(/Map to db01/).check();
  await button(page, "Check").click();
  await button(page, "Next step").click();

  const topology = page.getByRole("region", { name: "Topology" });
  await expect(topology).toContainText("Blocked: host has not rescanned");
  await expect(await on(page, "db01", ["lsblk"])).not.toContainText("sdb");
  await expect(await on(page, "db01", ["rescan-scsi-bus.sh"])).toContainText("1 new or changed device(s) found.");
  await expect(topology).toContainText("The host can use this LUN");
  await expect(await on(page, "db01", ["lsblk"])).toContainText("sdb");
  await page.reload();
  await expect(await on(page, "db01", ["multipath -ll"])).toContainText("size=50G");
  await page.getByLabel("name of the new disk").fill("sdb");
  await button(page, "Check").click();
  await button(page, "Finish lab").click();
  await expect(page.locator(".guide pre")).toContainText("Map LUN data01 to host db01");
});

test("Lab 4: the sheet flags a MAC address, and is kept after a reload", async ({ page }) => {
  await page.goto("/lab/plan-zoning");
  const alias = async (n: number, name: string, wwpn: string) => {
    if (n > 1) await button(page, "Add alias").click();
    await page.getByLabel(`Name, alias ${n}`).fill(name);
    await page.getByLabel(`WWPN, alias ${n}`).fill(wwpn);
  };
  await alias(1, "esx01_hba0", "10:00:00:00:c9:00:04:01");
  await alias(2, "esx02_hba0", "00:50:56:00:04:02");
  await alias(3, "array01_spa0", "50:00:00:00:aa:00:04:01");
  await expect(page.getByText("looks like a MAC address")).toBeVisible();
  await button(page, "Check").click();
  await expect(page.locator(".results .bad")).toHaveCount(1);
  await page.reload();
  await page.getByLabel("WWPN, alias 2").fill("10:00:00:00:c9:00:04:02");
  await expect(page.getByText("looks like a MAC address")).toHaveCount(0);
  await button(page, "Check").click();
  await expect(page.locator(".results .ok")).toHaveCount(1);
});

test("migration lab: record, compare, and find what the new switch lost", async ({ page }) => {
  await page.goto("/lab/before-and-after");
  await on(page, "SWA", ["configupload", "sftp", "backup01", "labuser", "SWA-before.txt", ""]);
  await page.keyboard.type("made-up-secret");
  await page.keyboard.press("Enter");
  const screen = page.locator(".console:visible .xterm-rows");
  await expect(screen).toContainText("configUpload complete");
  await expect(screen).not.toContainText("made-up-secret");
  await button(page, "Check").click();
  await button(page, "Next step").click();

  const record = async (file: string) => {
    await page.getByRole("tab", { name: "PuTTY log" }).click();
    await button(page, `Record ${file}.log`).click();
    await expect(await on(page, "SWA", ["switchshow", "cfgshow"])).toContainText("Effective configuration:");
    await expect(page.locator(".key-help")).toContainText(`Recording to ${file}.log`);
    await page.getByRole("tab", { name: "PuTTY log" }).click();
    await button(page, "Stop recording").click();
  };
  await record("before");
  await button(page, "Check").click();
  await button(page, "Next step").click();
  await expect(page.getByRole("button", { name: "Replace before.log" })).toBeDisabled();
  await record("after");
  const lost = page.getByRole("region", { name: "Comparison" }).locator("pre").first();
  await expect(lost).toContainText("z_web01_array01");
  await expect(lost).toContainText("Online    FC  F-Port  10:00:00:00:c9:00:07:02");
  await expect(lost).not.toContainText("db01_hba0");
  await page.getByLabel("Which port was Online").fill("1");
  await page.getByLabel("Which zone is missing").fill("z_web01_array01");
  await button(page, "Check").click();
  await button(page, "Next step").click();

  // A repair must survive going back a step and a reload: the migration happens only once.
  await on(page, "SWA", ["portenable 1"]);
  await button(page, "Previous").click();
  await button(page, "Previous").click();
  await button(page, "Next step").click();
  await button(page, "Next step").click();
  await page.reload();
  await button(page, "Check").click();
  await expect(page.locator(".results .ok")).toHaveCount(2);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("made-up-secret");
});

test("Lab 1 takes answers, and Enter checks them", async ({ page }) => {
  await page.goto("/lab/read-a-switch");
  const answer = page.getByLabel("What is the domain ID of this switch?");
  await answer.fill("1");
  await answer.press("Enter");
  await expect(page.locator(".results .bad")).toHaveCount(1);
  await answer.fill("3");
  await answer.press("Enter");
  await expect(page.locator(".results .ok")).toHaveCount(1);
});

test("a reload brings back the terminal text", async ({ page }) => {
  await page.goto("/lab/first-zone");
  await type(page, ["nsshow"]);
  await expect(screen(page)).toContainText("Local Name Server has");
  await page.reload();
  await expect(screen(page)).toContainText("Local Name Server has");
  await type(page, ["help"]);
  await expect(screen(page)).toContainText("cfgtransabort");
});

test("a lab that changed starts again, says so, and stays Done", async ({ page }) => {
  const change = (done: boolean) => page.evaluate((done) => {
    const saved = JSON.parse(localStorage.getItem("san-lab/first-zone")!);
    localStorage.setItem("san-lab/first-zone", JSON.stringify({ ...saved, lab: "an older version", session: { ...saved.session, done } }));
  }, done);
  const row = page.getByRole("link", { name: /Zone a host to its storage/ });
  for (const done of [false, true]) {
    await page.goto("/lab/first-zone");
    await type(page, ["switchshow"]);
    await expect(screen(page)).toContainText("switchBeacon");
    await change(done);
    await page.goto("/");
    await expect(row).toContainText(done ? "Done" : "Updated");
    await row.click();
    await expect(page.getByText("This lab has been updated.")).toBeVisible();
    await expect(screen(page)).not.toContainText("switchBeacon");
    await page.goto("/");
    await expect(row).toContainText(done ? "Done" : "Not started");
  }
});

test("says so when the browser does not save progress", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
  });
  await page.goto("/lab/first-zone");
  await expect(page.getByText("Your progress is not being saved.")).toHaveCount(0);
  await type(page, ["switchshow"]);
  await expect(page.getByText("Your progress is not being saved.")).toBeVisible();
  await expect(screen(page)).toContainText("switchBeacon");
});

test("every kind of page works under the security headers", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) blocked.push(m.text()); });
  const response = await page.goto("/");
  expect(response!.headers()["content-security-policy"]).toContain("script-src 'self'");
  for (const path of ["/lessons", "/lesson/start-here", "/lab/plan-zoning", "/lab/create-a-lun", "/lab/first-zone"]) await page.goto(path);
  await type(page, ["switchshow"]);
  await expect(screen(page)).toContainText("switchBeacon");
  expect(blocked).toEqual([]);

  // Injected code does not run.
  await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.injected = true";
    document.head.append(s);
  });
  expect(await page.evaluate(() => "injected" in window)).toBe(false);
  await expect.poll(() => blocked.length).toBeGreaterThan(0);
});

test("works offline after the first load of the catalog", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50));
  });
  await context.setOffline(true);
  await page.goto("/lab/first-zone");
  await type(page, ["switchshow"]);
  await expect(screen(page)).toContainText("switchBeacon");
  await page.goto("/lesson/first-zone");
  await expect(page.getByRole("heading", { name: "Zoning", exact: true })).toBeVisible();
});

test("a long line wraps and can still be edited", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lab/first-zone");
  await page.getByRole("tab", { name: "Lab", exact: true }).click();
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type(`alicreate "esx01_hba0", "${HOST}X"`);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await page.keyboard.type("alishow *");
  await page.keyboard.press("Enter");
  // One prompt for each line typed, and one waiting. A redraw fault would leave extra copies.
  await expect(screen(page)).toContainText("alias:");
  expect((await screen(page).innerText()).match(/SWA:admin>/g)).toHaveLength(3);
});

test.describe("speed", () => {
  test.use({ serviceWorkers: "block" });

  const javascript = async (page: Page, path: string) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const files = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => new URL(r.name).pathname));
    return files.filter((f) => f.endsWith(".js")).reduce((sum, f) => sum + gzipSync(readFileSync(`dist${f}`)).length, 0) / 1024;
  };

  test("pages stay within their JavaScript limits", async ({ page }) => {
    const catalog = await javascript(page, "/");
    const lab = await javascript(page, "/lab/first-zone");
    console.log(`JavaScript, gzipped: catalog ${catalog.toFixed(1)} KB, lab ${lab.toFixed(1)} KB`);
    expect(catalog).toBeLessThanOrEqual(120);
    expect(lab).toBeLessThanOrEqual(300);
  });

  test("output appears within 50 ms", async ({ page }) => {
    await page.goto("/lab/first-zone");
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      await page.locator(".xterm-helper-textarea").focus();
      await page.keyboard.press("Control+l");
      await page.keyboard.type("switchshow");
      await expect(screen(page)).toContainText("switchshow");
      // Start the watch first and wait for it, or Enter could arrive before it is ready.
      const time = await page.evaluateHandle(() => ({ taken: new Promise<number>((done) => {
        const rows = document.querySelector(".xterm-rows")!;
        let start = 0;
        document.addEventListener("keydown", () => { start = performance.now(); }, { capture: true, once: true });
        const watch = new MutationObserver(() => {
          if (!start || !rows.textContent!.includes("010700")) return;
          watch.disconnect();
          done(performance.now() - start);
        });
        watch.observe(rows, { childList: true, subtree: true, characterData: true });
      }) }));
      await page.keyboard.press("Enter");
      times.push(await time.evaluate((t) => t.taken));
    }
    console.log(`Command output: ${times.map((t) => t.toFixed(0)).join(", ")} ms`);
    expect(Math.max(...times)).toBeLessThanOrEqual(50);
  });
});

for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`layout at ${width} px, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height });
      const shot = async (name: string) => {
        await page.waitForTimeout(150); // a terminal that was hidden paints one frame later
        await page.screenshot({ path: `test-results/screens/${width}-${colorScheme}-${name}.png` });
        // Nothing wider than the page, and no text cut off inside its box.
        const faults = await page.evaluate(() => {
          const visible = [...document.querySelectorAll<HTMLElement>("h1,h2,h3,p,a,button,label,li,legend,summary,.status,.level,.lab-name")]
            .filter((e) => e.offsetParent && !e.closest(".xterm, .sr-only"));
          const cut = visible.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
          const out = visible.filter((e) => e.getBoundingClientRect().right > innerWidth + 1);
          const wide = document.documentElement.scrollWidth > innerWidth ? ["the page scrolls sideways"] : [];
          return [...wide, ...[...cut, ...out].map((e) => `${e.tagName} "${e.textContent!.slice(0, 40)}"`)];
        });
        expect(faults, name).toEqual([]);
      };
      const showLab = async () => { if (width < 900) await page.getByRole("tab", { name: "Lab", exact: true }).click(); };
      const showGuide = async () => { if (width < 900) await page.getByRole("tab", { name: "Guide", exact: true }).click(); };

      await page.goto("/lab/first-zone");
      await expect(page.locator(".xterm-rows")).toBeAttached();
      await expect(page.getByRole("tablist", { name: "Lab view" })).toBeVisible({ visible: width < 900 });
      await shot("lab-guide");
      await showLab();
      await type(page, ["switchshow", STEP1[0]!]);
      await expect(screen(page)).toContainText("alicreate");
      await button(page, "Check").click();
      await expect(page.locator(".results p")).toHaveCount(2);
      await shot("lab-terminal");
      await showGuide();
      await shot("lab-results");
      for (const [i, lines] of [STEP1.slice(1), STEP2, STEP3].entries()) {
        await showLab();
        await type(page, lines);
        await button(page, "Check").click();
        if (i === 2) await shot("lab-working");
        await button(page, i === 2 ? "Finish lab" : "Next step").click();
      }
      await expect(page.getByRole("heading", { name: "Lab finished" })).toBeVisible();
      await shot("lab-finished");
      await page.goto("/lab/start-here");
      // The last word on the page is the one most likely to push its meaning off the screen.
      await page.locator(".guide .term").last().click();
      const box = (await page.locator(".meaning:popover-open").boundingBox())!;
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true);
      await shot("start-guide");
      await page.goto("/lab/read-a-switch");
      await expect(page.locator(".xterm-rows")).toBeAttached();
      await showLab();
      await expect(screen(page)).toContainText("SWA:admin>"); // also when the terminal starts hidden
      await shot("lab1-topology");
      await page.goto("/lab/create-a-lun");
      await showLab();
      await expect(await on(page, "db01", ["rescan-scsi-bus.sh"])).toContainText("0 device(s) removed.");
      await shot("lab3-host");
      await page.getByRole("tab", { name: "array01" }).click();
      await page.getByLabel("Name", { exact: true }).fill("data01");
      await page.getByLabel("Size in GB").fill("50");
      await button(page, "Create LUN").click();
      await page.getByLabel(/Map to db01/).check();
      await shot("lab3-array");
      await page.goto("/lab/plan-zoning");
      await showLab();
      await page.getByLabel("Name, alias 1").fill("esx02_hba0");
      await page.getByLabel("WWPN, alias 1").fill("00:50:56:00:04:02");
      const wwpn = page.getByLabel("WWPN, alias 1");
      await wwpn.fill("10:00:00:00:c9:00:04:02");
      expect(await wwpn.evaluate((e) => e.scrollWidth <= e.clientWidth), "a whole WWPN is readable").toBe(true);
      await wwpn.fill("00:50:56:00:04:02");
      await shot("lab4-plan");
      await page.goto("/lab/find-a-bad-port");
      await showLab();
      await expect(await on(page, "SWA", ["porterrshow"])).toContainText("7:");
      await shot("bad-port");
      await page.goto("/lab/before-and-after");
      await showLab();
      for (const file of ["before", "after"]) {
        await page.getByRole("tab", { name: "PuTTY log" }).click();
        await button(page, `Record ${file}.log`).click();
        await on(page, "SWA", file === "before" ? ["cfgshow"] : ["switchshow"]);
      }
      await page.getByRole("tab", { name: "PuTTY log" }).click();
      await shot("putty-log");
      await page.goto("/");
      await shot("catalog");
      await page.goto("/lesson/start-here");
      await expect(page.getByRole("heading", { name: "Quiz" })).toBeVisible();
      await shot("lesson");
    });
  }
}
