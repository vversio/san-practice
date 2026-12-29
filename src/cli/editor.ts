export interface EditorHost {
  columns(): number;
  prompt(): string;
  secret?(): boolean; // a password is being typed, so show nothing
  submit(line: string): string; // runs the line, returns its output
  previous(): string;
  next(): string;
  complete(text: string): string[];
  cancel(): void;
}

export const crlf = (text: string): string => text.replace(/\r?\n/g, "\r\n");

/** The line being typed. Takes raw terminal input and returns what to write back to the screen. */
export class LineEditor {
  private line = "";
  private cursor = 0;

  constructor(private readonly host: EditorHost) {}

  input(data: string): string {
    // Escape sequences first, then single characters. A paste arrives as many characters at once.
    const keys = data.match(/\x1b(?:\[[0-9;]*[A-Za-z~]|O[A-Z]|[^[O])|[^]/gu) ?? [];
    return keys.map((key) => this.key(key)).join("");
  }

  /** Write the prompt and the current line, starting at an empty row. */
  draw(): string {
    const columns = this.host.columns();
    const prompt = this.host.prompt();
    const shown = this.host.secret?.() ? "" : this.line;
    const end = prompt.length + shown.length;
    const at = this.position();
    const up = Math.floor(end / columns) - Math.floor(at / columns);
    const right = at % columns;
    return (
      prompt + shown + (end % columns === 0 ? "\r\n" : "") + (up ? `\x1b[${up}A` : "") + "\r" + (right ? `\x1b[${right}C` : "")
    );
  }

  private key(key: string): string {
    switch (key) {
      case "\r": return this.enter();
      case "\t": return this.tab();
      case "\x03": return this.interrupt();
      case "\x0c": return "\x1b[2J\x1b[H" + this.draw();
      case "\x7f": case "\b": return this.erase(this.cursor - 1);
      case "\x1b[3~": return this.erase(this.cursor);
      case "\x15": return this.replace(this.line.slice(this.cursor), 0);
      case "\x1b[A": return this.recall(this.host.previous());
      case "\x1b[B": return this.recall(this.host.next());
      case "\x1b[D": return this.replace(this.line, this.cursor - 1);
      case "\x1b[C": return this.replace(this.line, this.cursor + 1);
      case "\x1b[H": case "\x1bOH": case "\x01": return this.replace(this.line, 0);
      case "\x1b[F": case "\x1bOF": case "\x05": return this.replace(this.line, this.line.length);
      default: return key < " " ? "" : this.insert(key);
    }
  }

  private position(): number {
    return this.host.prompt().length + (this.host.secret?.() ? 0 : this.cursor);
  }

  private insert(text: string): string {
    if (this.cursor < this.line.length) {
      return this.replace(this.line.slice(0, this.cursor) + text + this.line.slice(this.cursor), this.cursor + text.length);
    }
    // The usual case. Writing only the new text lets a screen reader say one letter, not the whole line.
    this.line += text;
    this.cursor += text.length;
    if (this.host.secret?.()) return "";
    return text + (this.position() % this.host.columns() === 0 ? "\r\n" : "");
  }

  private erase(index: number): string {
    if (index < 0 || index >= this.line.length) return "";
    return this.replace(this.line.slice(0, index) + this.line.slice(index + 1), index);
  }

  private recall(line: string): string {
    return this.replace(line, line.length);
  }

  private replace(line: string, cursor: number): string {
    const row = Math.floor(this.position() / this.host.columns());
    this.line = line;
    this.cursor = Math.max(0, Math.min(line.length, cursor));
    return (row ? `\x1b[${row}A` : "") + "\r\x1b[J" + this.draw();
  }

  /** Leave the line on screen and start a new row below it. */
  private leave(): string {
    const out = this.replace(this.line, this.line.length);
    this.line = "";
    this.cursor = 0;
    return out + "\r\n";
  }

  private enter(): string {
    const line = this.line;
    const out = this.leave();
    const result = this.host.submit(line);
    return out + (result ? crlf(result) + "\r\n" : "") + this.draw();
  }

  private interrupt(): string {
    const out = this.leave().replace(/\r\n$/, "^C\r\n");
    this.host.cancel();
    return out + this.draw();
  }

  private tab(): string {
    if (/\s/.test(this.line) || this.cursor < this.line.length) return "";
    const matches = this.host.complete(this.line);
    if (matches.length === 0) return "";
    if (matches.length === 1) return this.recall(matches[0]! + " ");
    let shared = matches[0]!;
    while (!matches.every((m) => m.startsWith(shared))) shared = shared.slice(0, -1);
    if (shared.length > this.line.length) return this.recall(shared);
    const typed = this.line;
    const out = this.leave();
    this.recall(typed);
    return out + matches.join("  ") + "\r\n" + this.draw();
  }
}
