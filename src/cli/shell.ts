import type { World } from "../engine/model";

/** What a command does: print text, change the world, or ask a yes/no question first. */
export interface Reply {
  output?: string;
  world?: World;
  confirm?: Confirm;
  ask?: Ask;
}

/** A question that takes any text as its answer. */
export interface Ask {
  question: string;
  secret?: boolean; // a password: never shown, logged or stored
  onAnswer(world: World, answer: string): Reply;
}

export interface Confirm {
  question: string; // shown as the prompt until it is answered
  onYes(world: World): Reply;
  onNo(): Reply;
}

export interface Command {
  summary: string;
  run(world: World, args: string[]): Reply;
}

/** One vendor's command set on one device. */
export interface Cli {
  prompt(world: World): string;
  commands: Record<string, Command>; // keys are lowercase
  exactCase?: boolean; // set where LSBLK is not lsblk
  unknown(name: string): string;
}

/**
 * Split a line into a command and its arguments. Commas or spaces separate arguments, quotes are optional,
 * and spaces around a semicolon do not split a member list. Returns null if a quote is not closed.
 */
export function tokenize(line: string): { name: string; args: string[] } | null {
  const text = line.trim();
  const name = /^\S*/.exec(text)![0];
  const args: string[] = [];
  let current = "";
  let started = false;
  let quoted = false;
  let gap = false;
  const push = () => {
    if (started) args.push(current);
    current = "";
    started = gap = false;
  };
  for (const c of text.slice(name.length)) {
    if (quoted && c !== '"') current += c;
    else if (quoted) quoted = false;
    else if (c === ",") push();
    else if (/\s/.test(c)) gap = started;
    else {
      if (gap && c !== ";" && !current.endsWith(";")) push();
      gap = false;
      started = true;
      if (c === '"') quoted = true;
      else current += c;
    }
  }
  if (quoted) return null;
  push();
  return { name: name.toLowerCase(), args };
}

/** One console: history and a pending question. The caller owns the world. */
export class Shell {
  private readonly history: string[];
  private position: number;
  private pending: Confirm | Ask | null = null;

  constructor(private readonly cli: Cli, history: string[] = []) {
    this.history = [...history];
    this.position = history.length;
  }

  /** True while a question waits, so the next line is an answer and not a command. */
  get asking(): boolean {
    return this.pending !== null;
  }

  /** True while a password is typed. */
  get secret(): boolean {
    return this.pending !== null && "secret" in this.pending;
  }

  prompt(world: World): string {
    return this.pending ? this.pending.question : this.cli.prompt(world);
  }

  /** Run one line. The output has no trailing newline. */
  run(world: World, line: string): { world: World; output: string } {
    const reply = this.pending ? this.answer(world, line) : this.execute(world, line);
    this.pending = reply.confirm ?? reply.ask ?? null;
    return { world: reply.world ?? world, output: reply.output ?? "" };
  }

  private answer(world: World, line: string): Reply {
    const pending = this.pending!;
    if ("onAnswer" in pending) return pending.onAnswer(world, line.trim());
    const answer = line.trim().toLowerCase();
    if (answer === "y" || answer === "yes") return pending.onYes(world);
    if (answer === "" || answer === "n" || answer === "no") return pending.onNo();
    return { confirm: pending }; // ask again
  }

  private execute(world: World, line: string): Reply {
    if (line.trim() === "") return {};
    this.history.push(line);
    this.position = this.history.length;
    const parsed = tokenize(line);
    if (!parsed) return { output: "lab: a quotation mark is not closed." };
    const { args } = parsed;
    const name = this.cli.exactCase ? /^\S*/.exec(line.trim())![0] : parsed.name;
    if (!Object.hasOwn(this.cli.commands, name)) return { output: this.cli.unknown(name) };
    return this.cli.commands[name]!.run(world, args);
  }

  /** Ctrl+C: drop a pending question. */
  cancel(): void {
    this.pending = null;
    this.position = this.history.length;
  }

  /** Up arrow. */
  previous(): string {
    if (this.pending) return "";
    this.position = Math.max(0, this.position - 1);
    return this.history[this.position] ?? "";
  }

  /** Down arrow. An empty line comes after the newest entry. */
  next(): string {
    if (this.pending) return "";
    this.position = Math.min(this.history.length, this.position + 1);
    return this.history[this.position] ?? "";
  }

  /** Tab: the command names that start with this text. */
  complete(text: string): string[] {
    if (this.pending) return [];
    return Object.keys(this.cli.commands).filter((n) => n.startsWith(text.toLowerCase())).sort();
  }
}
