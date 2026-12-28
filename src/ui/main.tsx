import { lazy, StrictMode, Suspense, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { labs } from "../labs";
import { Catalog } from "./Catalog";
import { Link, usePath } from "./router";
import "./styles.css";

// The terminal and the Markdown renderer load only with the pages that use them.
const LabPage = lazy(() => import("./LabPage"));
const LessonPage = lazy(() => import("./LessonPage"));
const LessonList = lazy(() => import("./LessonPage").then((m) => ({ default: m.LessonList })));

function Page({ path }: { path: string }) {
  if (path === "/") return <Catalog />;
  if (path === "/lessons") return <LessonList />;
  const [, kind, id] = path.split("/");
  const lab = labs.find((l) => l.id === id);
  if (kind === "lab" && lab) return <LabPage key={lab.id} lab={lab} />;
  if (kind === "lesson" && lab) return <LessonPage key={lab.id} lab={lab} />;
  return (
    <div className="page">
      <h1>Page not found</h1>
      <p><Link href="/">Go to the labs</Link></p>
    </div>
  );
}

function App() {
  const path = usePath();
  const main = useRef<HTMLElement>(null);
  const shown = useRef(path);
  useEffect(() => {
    if (shown.current === path) return;
    shown.current = path;
    window.scrollTo(0, 0);
    main.current?.focus(); // a keyboard or screen reader user starts at the new page
  }, [path]);

  const isLab = path.startsWith("/lab/");
  return (
    <div className={isLab ? "app app-lab" : "app"}>
      {!isLab && (
        <header className="site-header">
          <Link href="/" className="site-name">SAN practice lab</Link>
          <nav aria-label="Main">
            <Link href="/" aria-current={path === "/" ? "page" : undefined}>Labs</Link>
            <Link href="/lessons" aria-current={path.startsWith("/lesson") ? "page" : undefined}>Lessons</Link>
          </nav>
        </header>
      )}
      <main ref={main} tabIndex={-1}>
        <Suspense fallback={<p className="page">Loading…</p>}>
          <Page path={path} />
        </Suspense>
      </main>
      <footer className="site-footer">
        A learning simulator. Check commands against your vendor's guide before using them on real equipment.
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));
}
