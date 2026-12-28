import type { KeyboardEvent } from "react";

interface Props {
  label: string;
  tabs: { id: string; name: string }[];
  selected: string;
  onSelect(id: string): void;
  className?: string;
}

/** Tab "x" controls the element with the id "panel-x". Arrow keys move between tabs. */
export function Tabs({ label, tabs, selected, onSelect, className = "" }: Props) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step || e.ctrlKey) return;
    const at = tabs.findIndex((t) => t.id === selected);
    const next = tabs[(at + step + tabs.length) % tabs.length]!;
    onSelect(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={`tabs ${className}`} onKeyDown={onKeyDown}>
      {tabs.map((t) => (
        <button
          key={t.id} id={`tab-${t.id}`} type="button" role="tab"
          aria-selected={t.id === selected} aria-controls={`panel-${t.id}`} tabIndex={t.id === selected ? 0 : -1}
          onClick={() => onSelect(t.id)}
        >
          {t.name}
        </button>
      ))}
    </div>
  );
}
