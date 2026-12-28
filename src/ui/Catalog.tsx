import { useEffect } from "react";
import { labs } from "../labs";
import { Link } from "./router";
import { progress } from "./session";

const LEVELS = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" } as const;

export function Catalog() {
  useEffect(() => { document.title = "SAN practice lab"; }, []);
  const rows = labs.map((lab) => ({ lab, ...progress(lab) }));
  const last = rows.filter((r) => r.openedAt !== null).sort((a, b) => b.openedAt! - a.openedAt!)[0];
  const tracks = [...new Set(labs.map((l) => l.track))];

  return (
    <div className="page">
      <h1>Labs</h1>
      {last && (
        <Link href={`/lab/${last.lab.id}`} className="continue">
          <strong>Continue</strong>
          <span>{last.lab.title}</span>
          <span className="muted">{last.status}</span>
        </Link>
      )}
      {tracks.map((track) => (
        <section key={track}>
          <h2>{track}</h2>
          <ul className="labs">
            {rows.filter((r) => r.lab.track === track).map(({ lab, status }) => (
              <li key={lab.id}>
                <Link href={`/lab/${lab.id}`} className="lab-row">
                  <span className="lab-name">
                    <strong>{lab.title}</strong>
                    {lab.mode === "challenge" && <span className="tag">Challenge</span>}
                    <span className="muted">{lab.goal}</span>
                  </span>
                  <span className="level">
                    <svg width="20" height="14" aria-hidden="true">
                      {[1, 2, 3].map((n) => (
                        <rect key={n} className={n <= lab.difficulty ? "bar bar-on" : "bar"} x={(n - 1) * 7 + 0.5} y={14 - n * 4} width="5" height={n * 4 - 0.5} />
                      ))}
                    </svg>
                    {LEVELS[lab.difficulty]}
                  </span>
                  <span>{lab.minutes} min</span>
                  <span className={status === "Done" ? "status ok" : "status"}>{status}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
