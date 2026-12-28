import { useState } from "react";
import Markdown from "react-markdown";
import { markTerms, Term } from "./terms";

/** Copies text. It never runs a command. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-label={label === "Copy" ? `Copy ${text}` : undefined}>
      {copied ? "Copied" : label}
    </button>
  );
}

export function Prose({ text, copy = false }: { text: string; copy?: boolean }) {
  return (
    <div className="prose">
      <Markdown
        rehypePlugins={[markTerms]}
        components={{
          dfn: ({ title, children }) => <Term meaning={title!}>{children}</Term>,
          ...(copy && {
            code: ({ children }) => <span className="code"><code>{children}</code><CopyButton text={String(children)} /></span>,
          }),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
