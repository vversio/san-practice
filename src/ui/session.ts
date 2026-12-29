import { describe, runCheck } from "../engine/checks";
import type { World } from "../engine/model";
import { emptyLogs, type Logs } from "../engine/log";
import { emptyPlan, PARTS, type Plan } from "../engine/plan";
import type { Lab } from "../labs/load";

export interface Result {
  ok: boolean;
  text: string;
}

/** Everything about one learner in one lab. Saved in the browser as it is. */
export interface Session {
  step: number;
  world: World;
  passed: boolean[]; // per step
  failures: number[]; // failed checks per step
  results: Result[];
  answers: Record<string, string>; // key is "step/check"
  commands: { on: string; run: string }[]; // also what was done on the Array tab, in words
  plan: Plan; // the planning sheet
  logs: Logs;
  recording: keyof Logs | null;
  reached: number; // the furthest step so far, so an event happens only once
  finished: boolean; // the summary is showing
  done: boolean; // finished at least once, survives a reset and a change to the lab
  screens: Record<string, string>; // what each terminal showed, so a reload can show it again
  restarted: boolean; // the lab changed since it was started, so it had to begin again
}

export type Action =
  | { type: "ran"; on: string; run: string | null; world: World; shown?: string } // run is null for an answer to a question
  | { type: "record"; file: keyof Logs | null }
  | { type: "answer"; key: string; value: string }
  | { type: "plan"; plan: Plan }
  | { type: "check" }
  | { type: "previous" }
  | { type: "next" }
  | { type: "reset" };

export function newSession(lab: Lab): Session {
  return {
    step: 0,
    world: lab.world,
    passed: lab.steps.map(() => false),
    failures: lab.steps.map(() => 0),
    results: [],
    answers: {},
    commands: [],
    plan: emptyPlan(),
    logs: emptyLogs,
    recording: null,
    reached: 0,
    finished: false,
    done: false,
    screens: {},
    restarted: false,
  };
}

// Browsers give a site about 5 MB for everything it saves.
const SCREEN_LIMIT = 20_000;

export const answerKey = (step: number, check: number): string => `${step}/${check}`;

export const isStarted = (s: Session): boolean =>
  s.commands.length > 0 || s.results.length > 0 || Object.keys(s.answers).length > 0 || PARTS.some((p) => s.plan[p].some((r) => r.name || r.members)) || s.passed.includes(true);

/** The first time a step is reached. What others did in the meantime also ends any recording. */
function arrive(lab: Lab, s: Session): Partial<Session> {
  const event = lab.steps[s.step + 1]!.event;
  return { reached: s.step + 1, ...(event && { world: event, recording: null }) };
}

/** True once an event has changed the switch, so the log from before it cannot be made again. */
export const isAfterEvent = (lab: Lab, s: Session): boolean => lab.steps.slice(0, s.reached + 1).some((step) => step.event);

export const reducer = (lab: Lab) => (s: Session, action: Action): Session => {
  switch (action.type) {
    case "ran":
      return {
        ...s,
        world: action.world,
        commands: action.run === null ? s.commands : [...s.commands, { on: action.on, run: action.run }],
        logs: s.recording && action.shown ? { ...s.logs, [s.recording]: s.logs[s.recording] + action.shown } : s.logs,
        screens: action.shown ? { ...s.screens, [action.on]: ((s.screens[action.on] ?? "") + action.shown).slice(-SCREEN_LIMIT) } : s.screens,
      };
    case "record":
      // A new recording starts empty, so a step that was passed with the old one has to be checked again.
      return {
        ...s,
        recording: action.file,
        ...(action.file && { logs: { ...s.logs, [action.file]: "" }, passed: s.passed.with(s.step, false), results: [] }),
      };
    case "answer":
      return { ...s, answers: { ...s.answers, [action.key]: action.value } };
    case "plan":
      return { ...s, plan: action.plan };
    case "check": {
      const results = lab.steps[s.step]!.checks.map((check, i) => {
        const ok = runCheck(s.world, check, s.answers[answerKey(s.step, i)], s.plan, s.logs);
        return { ok, text: ok ? describe(check) : check.fail };
      });
      const ok = results.every((r) => r.ok);
      return {
        ...s,
        results,
        passed: s.passed.with(s.step, ok),
        failures: ok ? s.failures : s.failures.with(s.step, s.failures[s.step]! + 1),
      };
    }
    case "previous":
      return s.finished ? { ...s, finished: false } : { ...s, step: Math.max(0, s.step - 1), results: [] };
    case "next":
      if (!s.passed[s.step]) return s;
      if (s.step === lab.steps.length - 1) return { ...s, finished: true, done: true, results: [] };
      return { ...s, step: s.step + 1, results: [], ...(s.step === s.reached && arrive(lab, s)) };
    case "reset":
      return { ...newSession(lab), done: s.done };
  }
};

interface Stored {
  lab: string; // the lab as it was, because old progress may not fit a lab that has since changed
  at: number;
  session: Session;
}

const key = (lab: Lab): string => `san-lab/${lab.id}`;
const fingerprint = (lab: Lab): string => JSON.stringify([lab.world, lab.steps.map((s) => (s.event ? [s.checks, s.event] : s.checks))]);

function read(lab: Lab): Stored | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key(lab)) ?? "null") as Stored | null;
    if (!stored?.session) return null;
    if (stored.lab === fingerprint(lab)) return stored;
    return { ...stored, session: { ...newSession(lab), done: stored.session.done === true, restarted: true } };
  } catch {
    return null; // storage is blocked or damaged, so start fresh
  }
}

export const loadSession = (lab: Lab): Session => ({ ...newSession(lab), ...read(lab)?.session }); // fills in anything an older version did not save

/** Returns false when the browser did not save it. */
export function saveSession(lab: Lab, session: Session): boolean {
  try {
    if (!isStarted(session) && !session.done) localStorage.removeItem(key(lab));
    else localStorage.setItem(key(lab), JSON.stringify({ lab: fingerprint(lab), at: Date.now(), session } satisfies Stored));
    return true;
  } catch {
    return false; // storage is full or blocked
  }
}

export interface Progress {
  status: string;
  openedAt: number | null; // set only while the lab is unfinished
}

export function progress(lab: Lab): Progress {
  const stored = read(lab);
  if (!stored) return { status: "Not started", openedAt: null };
  if (stored.session.done) return { status: "Done", openedAt: null };
  if (stored.session.restarted && !isStarted(stored.session)) return { status: "Updated", openedAt: null };
  return { status: `Step ${stored.session.step + 1} of ${lab.steps.length}`, openedAt: stored.at };
}
