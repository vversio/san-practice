import { expect, test } from "vitest";
import { LineEditor } from "../src/cli/editor";
import { Shell } from "../src/cli/shell";
import { fosCli } from "../src/cli/fos";
import { lab2World } from "./world";

const UP = "\x1b[A", DOWN = "\x1b[B", LEFT = "\x1b[D", HOME = "\x1b[H", DELETE = "\x1b[3~";

function editor() {
  let world = lab2World();
  const shell = new Shell(fosCli("fab-a"));
  const lines: string[] = [];
  const e = new LineEditor({
    columns: () => 80,
    prompt: () => shell.prompt(world),
    secret: () => shell.secret,
    submit(line) {
      lines.push(line);
      const result = shell.run(world, line);
      world = result.world;
      return result.output;
    },
    previous: () => shell.previous(),
    next: () => shell.next(),
    complete: (t) => shell.complete(t),
    cancel: () => shell.cancel(),
  });
  return { lines, shell, type: (...keys: string[]) => keys.map((k) => e.input(k)).join("") };
}

test("typing, moving and erasing", () => {
  const e = editor();
  e.type("nshow", LEFT, LEFT, LEFT, LEFT, "s", "\r"); // insert in the middle
  e.type("xhelpp", "\x7f", HOME, DELETE, "\r");
  e.type("wrong", "\x15", "help", "\r"); // Ctrl+U clears the line
  expect(e.lines).toEqual(["nsshow", "help", "help"]);
});

test("up and down walk the history", () => {
  const e = editor();
  e.type("nsshow\r", "help\r", UP, UP, "\r", UP, UP, DOWN, DOWN, "cfgshow\r");
  expect(e.lines).toEqual(["nsshow", "help", "nsshow", "cfgshow"]);
});

test("Tab completes a command name, or lists the choices", () => {
  const e = editor();
  e.type("sw\t", "\r");
  expect(e.lines).toEqual(["switchshow "]);
  expect(e.type("cfgs\t")).toContain("cfgsave  cfgshow\r\n");
  e.type("h\t\r");
  expect(e.lines[1]).toBe("cfgshow ");
  expect(e.type("zzz\t")).toBe("zzz");
});

test("Ctrl+C drops the line and any question, and Ctrl+L clears the screen", () => {
  const e = editor();
  expect(e.type("cfgena", "\x03")).toContain("^C\r\n");
  e.type("cfgenable X\r");
  expect(e.shell.asking).toBe(true);
  e.type("\x03");
  expect(e.shell.asking).toBe(false);
  expect(e.type("abc", "\x0c")).toMatch(/\x1b\[2J\x1b\[HSWA:admin> abc/);
  e.type("\x15", "help\r");
  expect(e.lines).toEqual(["cfgenable X", "help"]);
});

test("a paste of several lines runs each one", () => {
  const e = editor();
  e.type("nsshow\rhelp\rcfg");
  expect(e.lines).toEqual(["nsshow", "help"]);
});

test("a password is never shown, and is not kept anywhere", () => {
  const e = editor();
  e.type("configupload\r", "sftp\r", "backup01\r", "labuser\r", "a.txt\r", "\r");
  const shown = e.type(..."hunter2", LEFT, "x", "\x7f", HOME, DELETE, "\r");
  expect(shown).toContain("configUpload complete");
  expect(shown).not.toMatch(/[hu]unter|nter2/);
  expect(e.type(UP)).toContain("configupload");
  expect(JSON.stringify(e.shell)).not.toContain("nter2");
});
