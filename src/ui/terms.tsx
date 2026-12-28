import { useId, useRef, type ReactNode } from "react";

const entries = Object.values(
  import.meta.glob<{ words: string[]; meaning: string }[]>("../lessons/glossary.yaml", { eager: true, import: "default" }),
)[0]!;
const meanings = new Map(entries.flatMap((e) => e.words.map((w) => [w.toLowerCase(), e.meaning] as const)));
const words = [...meanings.keys()].sort((a, b) => b.length - a.length);
const MATCH = new RegExp(`\\b(${words.join("|")})(?:es|s)?\\b`, "gi");

/** The parts of the Markdown tree that this file reads. */
interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

const SKIP = /^(h[1-6]|code|pre|a)$/;

/** A Markdown plugin: marks the first use of each glossary word as <dfn>. */
export const markTerms = () => (tree: Node): void => {
  const seen = new Set<string>();
  const split = (text: string): Node[] => {
    const out: Node[] = [];
    let end = 0;
    for (const m of text.matchAll(MATCH)) {
      const meaning = meanings.get(m[1]!.toLowerCase())!;
      if (seen.has(meaning)) continue;
      seen.add(meaning);
      out.push({ type: "text", value: text.slice(end, m.index) });
      out.push({ type: "element", tagName: "dfn", properties: { title: meaning }, children: [{ type: "text", value: m[0] }] });
      end = m.index + m[0].length;
    }
    return [...out, { type: "text", value: text.slice(end) }];
  };
  const walk = (node: Node): void => {
    node.children = node.children?.flatMap((child) => {
      if (child.type === "text") return split(child.value!);
      if (!SKIP.test(child.tagName ?? "")) walk(child);
      return [child];
    });
  };
  walk(tree);
};

/** A word to select for its meaning. The browser's own popover closes on Escape or a click elsewhere. */
export function Term({ meaning, children }: { meaning: string; children: ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLSpanElement>(null);

  const place = () => {
    const word = button.current!.getBoundingClientRect();
    const { style } = note.current!;
    const above = word.bottom > innerHeight - 160;
    style.left = `${Math.max(8, Math.min(word.left, innerWidth - 296))}px`;
    style.top = above ? "auto" : `${word.bottom + 6}px`;
    style.bottom = above ? `${innerHeight - word.top + 6}px` : "auto";
    // It stays where it opened, so close it when the text moves away.
    addEventListener("scroll", () => note.current?.hidePopover(), { capture: true, once: true });
  };

  return (
    <>
      <button ref={button} type="button" className="term" popoverTarget={id}>{children}</button>
      <span ref={note} id={id} popover="auto" role="note" className="meaning" onBeforeToggle={(e) => { if (e.newState === "open") place(); }}>
        {meaning}
      </span>
    </>
  );
}
