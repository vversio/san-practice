/** What a terminal showed while it was being recorded, as PuTTY's session log would keep it. */
export interface Logs {
  before: string;
  after: string;
}

export const emptyLogs: Logs = { before: "", after: "" };

/** Lines that only one of the two logs has. Order does not matter, only what is there. */
export function compareLogs({ before, after }: Logs): Logs {
  const lines = (log: string) => log.split("\n").map((l) => l.trimEnd()).filter(Boolean);
  const without = (a: string, b: string) => {
    const other = new Set(lines(b));
    return [...new Set(lines(a))].filter((l) => !other.has(l)).join("\n");
  };
  return { before: without(before, after), after: without(after, before) };
}
