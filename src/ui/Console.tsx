import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useRef, type RefObject } from "react";
import { crlf, LineEditor } from "../cli/editor";
import { Shell, type Cli } from "../cli/shell";
import type { World } from "../engine/model";

interface Props {
  id: string; // the switch or host this console is on
  cli(id: string): Cli;
  hidden: boolean;
  world: RefObject<World>; // always the newest world, also between two lines of one paste
  history: string[];
  screen: string; // what it showed before the page was reloaded
  onRun(run: string | null, world: World, shown: string): void; // shown is what a session log would keep
  onLeave(): void;
}

export function Console({ id, cli, hidden, world, history, screen, onRun, onLeave }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ onRun, onLeave, history, screen });
  latest.current = { ...latest.current, onRun, onLeave };

  useEffect(() => {
    const term = new Terminal({
      fontSize: 14,
      fontFamily: 'ui-monospace, "Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace',
      theme: { background: "#0C1519", foreground: "#D5E1E5", cursor: "#D5E1E5", selectionBackground: "#35505B" },
      screenReaderMode: true,
      cursorBlink: false,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(box.current!);

    const shell = new Shell(cli(id), latest.current.history);
    const editor = new LineEditor({
      columns: () => term.cols,
      prompt: () => shell.prompt(world.current),
      secret: () => shell.secret,
      submit(line) {
        const typed = shell.prompt(world.current) + (shell.secret ? "" : line);
        const command = shell.asking || line.trim() === "" ? null : line.trim();
        const result = shell.run(world.current, line);
        world.current = result.world;
        latest.current.onRun(command, result.world, `${typed}\n${result.output && `${result.output}\n`}`);
        return result.output;
      },
      previous: () => shell.previous(),
      next: () => shell.next(),
      complete: (text) => shell.complete(text),
      cancel: () => shell.cancel(),
    });

    term.attachCustomKeyEventHandler((e) => {
      if (!(e.ctrlKey && e.shiftKey && e.key === "ArrowLeft")) return true;
      e.preventDefault();
      if (e.type === "keydown") latest.current.onLeave();
      return false;
    });
    // A resize just before the output can leave the view scrolled up, so go to the newest line after each input.
    term.onData((data) => term.write(editor.input(data), () => term.scrollToBottom()));

    // Size the terminal before the first prompt, and again whenever its box changes. A hidden box has no size.
    const resize = () => { if (box.current?.clientWidth) fit.fit(); };
    resize();
    term.write(crlf(latest.current.screen) + editor.draw());
    const observer = new ResizeObserver(resize);
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      term.dispose();
    };
  }, [id, cli, world]);

  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="console" hidden={hidden}>
      <div ref={box} className="console-box" />
    </div>
  );
}
