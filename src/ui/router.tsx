import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

const CHANGED = "san-lab:navigate";

export function navigate(path: string): void {
  history.pushState(null, "", path);
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(update: () => void): () => void {
  window.addEventListener(CHANGED, update);
  window.addEventListener("popstate", update);
  return () => {
    window.removeEventListener(CHANGED, update);
    window.removeEventListener("popstate", update);
  };
}

export const usePath = (): string => useSyncExternalStore(subscribe, () => location.pathname);

export function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const onClick = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={onClick} {...rest} />;
}
