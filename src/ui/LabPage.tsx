import { useEffect, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { fosCli } from "../cli/fos";
import { hostCli } from "../cli/host";
import { labs } from "../labs";
import { LOG, PLAN, type Action, type Lab } from "../labs/load";
import { ArrayPanel } from "./ArrayPanel";
import { Console } from "./Console";
import { LogPanel } from "./LogPanel";
import { PlanSheet } from "./PlanSheet";
import { CopyButton, Prose } from "./Prose";
import { Link } from "./router";
import { answerKey, isAfterEvent, isStarted, loadSession, reducer, saveSession } from "./session";
import { Tabs } from "./Tabs";
import { Topology } from "./Topology";

const MIN = 20;
const MAX = 55;

export default function LabPage({ lab }: { lab: Lab }) {
  const [session, dispatch] = useReducer(reducer(lab), lab, loadSession);
  const [round, setRound] = useState(0); // a reset starts new consoles
  const [view, setView] = useState("guide"); // which half shows on a narrow screen
  const [consoleId, setConsole] = useState(lab.consoles[0]!);
  const [split, setSplit] = useState(38);
  const [topologyOpen, setTopologyOpen] = useState(true);
  const [unsaved, setUnsaved] = useState(false);
  const world = useRef(session.world);
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { document.title = `${lab.title} - SAN practice lab`; }, [lab]);
  useEffect(() => setUnsaved(!saveSession(lab, session)), [lab, session]);

  const { step: at, finished, results } = session;
  const step = lab.steps[at]!;
  const device = (id: string) =>
    [...lab.world.switches, ...lab.world.hosts, ...lab.world.arrays].find((d) => d.id === id)?.name ?? (id === LOG ? "PuTTY log" : "Plan");
  const isArray = (id: string) => lab.world.arrays.some((a) => a.id === id);
  const isLast = at === lab.steps.length - 1;
  const position = `Step ${at + 1} of ${lab.steps.length}`;

  // An event changes the world from outside the consoles.
  useEffect(() => { world.current = session.world; }, [session.reached]);

  // Start reading the new step from its title.
  const shown = useRef(`${at} ${finished}`);
  useEffect(() => {
    if (shown.current === `${at} ${finished}`) return;
    shown.current = `${at} ${finished}`;
    setView("guide");
    heading.current?.focus();
  }, [at, finished]);

  const toGuide = () => {
    setView("guide");
    // The guide may be hidden until the next paint on a narrow screen.
    requestAnimationFrame(() => heading.current?.focus());
  };

  const reset = () => {
    world.current = lab.world;
    dispatch({ type: "reset" });
    setRound(round + 1);
    resetDialog.current?.close();
  };

  const onDividerKey = (e: KeyboardEvent) => {
    const move = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
    if (move) setSplit((s) => Math.max(MIN, Math.min(MAX, s + move)));
  };
  const onDividerMove = (e: PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = root.current!.getBoundingClientRect();
    setSplit(Math.max(MIN, Math.min(MAX, ((e.clientX - left) / width) * 100)));
  };

  return (
    <div className="lab" ref={root} data-view={view} style={{ "--split": `${split}%` } as CSSProperties}>
      <header className="lab-header">
        <Link href="/">Labs</Link>
        <h1>{lab.title}</h1>
        <span className="muted">{finished ? "Finished" : position}</span>
        <button type="button" onClick={() => resetDialog.current?.showModal()}>Reset lab</button>
      </header>

      <Tabs
        label="Lab view" className="view-tabs" selected={view} onSelect={setView}
        tabs={[{ id: "guide", name: "Guide" }, { id: "lab", name: "Lab" }]}
      />

      <section id="panel-guide" className="guide" aria-label="Guide">
        <div role="status">
          {unsaved && (
            <p className="read-first"><strong>Your progress is not being saved.</strong> This browser blocks or has run out of storage for this site. You can go on, but a reload starts the lab again.</p>
          )}
          {session.restarted && !isStarted(session) && (
            <p className="read-first"><strong>This lab has been updated.</strong> Your earlier steps no longer fit, so it starts from the beginning.</p>
          )}
        </div>
        <ol className="markers" aria-label="Steps">
          {lab.steps.map((s, i) => (
            <li key={i} aria-current={i === at && !finished ? "step" : undefined} className={session.passed[i] ? "passed" : ""}>
              {i + 1}
              <span className="sr-only">{`${s.title}${session.passed[i] ? ", passed" : ""}`}</span>
            </li>
          ))}
        </ol>
        {finished ? (
          <Summary lab={lab} commands={session.commands} heading={heading} />
        ) : (
          <div key={at}>
            {at === 0 && (
              <p className="read-first">
                <strong>Read this first:</strong> <Link href={`/lesson/${lab.id}`}>the lesson for this lab</Link>, about 3 minutes.
              </p>
            )}
            <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
            <Prose text={step.text} copy />
            {step.checks.map((check, i) =>
              check.type === "answer" ? (
                <label key={i} className="answer">
                  {check.question}
                  <input
                    type="text" autoComplete="off" spellCheck={false} value={session.answers[answerKey(at, i)] ?? ""}
                    onChange={(e) => dispatch({ type: "answer", key: answerKey(at, i), value: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") dispatch({ type: "check" }); }}
                  />
                </label>
              ) : null,
            )}
            <details>
              <summary>Hint</summary>
              <Prose text={step.hint} copy />
            </details>
            <Solution step={step} allowed={session.failures[at]! > 0 || session.passed[at]!} />
          </div>
        )}
      </section>

      <div className="lab-footer">
        <div className="results" aria-live="polite">
          {results.map((r, i) => (
            <p key={i} className={r.ok ? "ok" : "bad"}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d={r.ok ? "M3 8.5l3.5 3.5L13 4.5" : "M4 4l8 8M12 4l-8 8"} />
              </svg>
              <span><span className="sr-only">{r.ok ? "Passed: " : "Not yet: "}</span>{r.text}</span>
            </p>
          ))}
        </div>
        <div className="actions">
          <button type="button" disabled={at === 0 && !finished} onClick={() => dispatch({ type: "previous" })}>Previous</button>
          {finished ? (
            <NextLab lab={lab} />
          ) : session.passed[at] ? (
            <button type="button" className="primary" onClick={() => dispatch({ type: "next" })}>{isLast ? "Finish lab" : "Next step"}</button>
          ) : (
            <button type="button" className="primary" onClick={() => dispatch({ type: "check" })}>Check</button>
          )}
        </div>
      </div>

      <div
        className="divider" role="separator" tabIndex={0} aria-label="Guide width" aria-orientation="vertical"
        aria-valuenow={Math.round(split)} aria-valuemin={MIN} aria-valuemax={MAX}
        onKeyDown={onDividerKey} onPointerMove={onDividerMove}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      />

      <section id="panel-lab" className="workspace" aria-label="Lab">
        <Tabs
          label="Consoles" selected={consoleId} onSelect={setConsole}
          tabs={lab.consoles.map((id) => ({ id, name: device(id) }))}
        />
        {lab.consoles.map((id) => id === PLAN ? (
          <PlanSheet key={id} id={id} hidden={id !== consoleId} plan={session.plan} onChange={(plan) => dispatch({ type: "plan", plan })} />
        ) : id === LOG ? (
          <LogPanel
            key={id} id={id} hidden={id !== consoleId} logs={session.logs} recording={session.recording}
            locked={isAfterEvent(lab, session)} onRecord={(file) => dispatch({ type: "record", file })}
          />
        ) : isArray(id) ? (
          <ArrayPanel
            key={`${id} ${round}`} id={id} hidden={id !== consoleId} world={session.world}
            onChange={(did, next) => {
              world.current = next;
              dispatch({ type: "ran", on: id, run: did, world: next });
            }}
          />
        ) : (
          <Console
            key={`${id} ${round}`} id={id} hidden={id !== consoleId} world={world}
            cli={lab.world.hosts.some((h) => h.id === id) ? hostCli : fosCli}
            history={session.commands.filter((c) => c.on === id).map((c) => c.run)}
            screen={session.screens[id] ?? ""}
            onRun={(run, next, shown) => dispatch({ type: "ran", on: id, run, world: next, shown })}
            onLeave={toGuide}
          />
        ))}
        <p className="key-help" hidden={[PLAN, LOG].includes(consoleId) || isArray(consoleId)}>
          {session.recording && <strong>Recording to {session.recording}.log. </strong>}
          Press Ctrl+Shift+Left to go from the terminal back to the guide.</p>
        <section className="topology" aria-label="Topology">
          <header>
            <h2>Topology</h2>
            <button type="button" aria-expanded={topologyOpen} onClick={() => setTopologyOpen(!topologyOpen)}>
              {topologyOpen ? "Collapse" : "Expand"}
            </button>
          </header>
          {topologyOpen && <Topology world={session.world} />}
        </section>
      </section>

      <dialog ref={resetDialog} aria-labelledby="reset-title">
        <h2 id="reset-title">Reset this lab?</h2>
        <p>Everything goes back to its starting state, and your steps and answers in this lab are cleared.</p>
        <div className="actions">
          <button type="button" onClick={() => resetDialog.current?.close()}>Keep my work</button>
          <button type="button" className="primary" onClick={reset}>Reset lab</button>
        </div>
      </dialog>
    </div>
  );
}

function Solution({ step, allowed }: { step: Lab["steps"][number]; allowed: boolean }) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const answers = step.checks.flatMap((c) => (c.type === "answer" ? [{ question: c.question, answer: c.expect[0]! }] : []));
  return (
    <>
      <details open={open}>
        <summary
          onClick={(e) => {
            e.preventDefault();
            if (open || allowed) setOpen(!open);
            else setAsking(true);
          }}
        >
          Solution
        </summary>
        {step.solution.map((action, i) => <SolutionStep key={i} action={action} />)}
        {answers.map((a) => <p key={a.question}>{a.question} <strong>{a.answer}</strong></p>)}
      </details>
      <SolutionConfirm show={asking} onYes={() => { setAsking(false); setOpen(true); }} onNo={() => setAsking(false)} />
    </>
  );
}

function SolutionStep({ action }: { action: Action }) {
  if ("record" in action) return <p>On the PuTTY log tab, {action.record ? `start recording ${action.record}.log` : "stop recording"}.</p>;
  if ("run" in action && !action.run) return <p>Press Enter to accept the suggestion.</p>;
  if ("run" in action) return <div className="command"><code>{action.run}</code><CopyButton text={action.run} /></div>;
  if ("createLun" in action) return <p>Create a LUN named <code>{action.createLun.name}</code> with a size of {action.createLun.sizeGb} GB.</p>;
  if ("mapLun" in action) return <p>Map <code>{action.mapLun.lun}</code> to <code>{action.mapLun.host}</code>.</p>;
  return (
    <ul>
      {Object.values(action.plan).flatMap((rows: Record<string, string[]>) =>
        Object.entries(rows).map(([name, members]) => <li key={name}><code>{name}</code>: <code>{members.join("; ")}</code></li>),
      )}
    </ul>
  );
}

function SolutionConfirm({ show, onYes, onNo }: { show: boolean; onYes(): void; onNo(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (show) dialog.current?.showModal();
    else dialog.current?.close();
  }, [show]);
  return (
    <dialog ref={dialog} aria-labelledby="solution-title" onClose={onNo}>
      <h2 id="solution-title">Show the solution?</h2>
      <p>You have not checked your own answer yet. Trying first helps you remember it.</p>
      <div className="actions">
        <button type="button" onClick={onNo}>Keep trying</button>
        <button type="button" className="primary" onClick={onYes}>Show solution</button>
      </div>
    </dialog>
  );
}

function Summary({ lab, commands, heading }: {
  lab: Lab;
  commands: { on: string; run: string }[];
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const used = [...new Set(commands.map((c) => c.run))];
  const notes = [
    `# ${lab.title}`, "", ...lab.learned.map((l) => `- ${l}`), "", "What I did:", "", ...used.map((c) => `    ${c}`), "",
  ].join("\n");
  return (
    <div>
      <h2 ref={heading} tabIndex={-1}>Lab finished</h2>
      <h3>What you learned</h3>
      <ul>{lab.learned.map((l) => <li key={l}>{l}</li>)}</ul>
      <h3>What you did</h3>
      {used.length ? <pre>{used.join("\n")}</pre> : <p>None.</p>}
      <p><CopyButton text={notes} label="Copy as notes" /></p>
      <p><Link href={`/lesson/${lab.id}`}>Read the lesson for this lab</Link></p>
    </div>
  );
}

function NextLab({ lab }: { lab: Lab }) {
  const next = labs[labs.indexOf(lab) + 1];
  return next
    ? <Link href={`/lab/${next.id}`} className="button primary">Next lab: {next.title}</Link>
    : <Link href="/" className="button primary">Back to labs</Link>;
}
