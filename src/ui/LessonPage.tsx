import { useEffect, useState } from "react";
import { labs } from "../labs";
import type { Lab } from "../labs/load";
import { PathPicture } from "./PathPicture";
import { Prose } from "./Prose";
import { Link } from "./router";

interface Lesson {
  title: string;
  body: string;
  picture?: boolean; // show the NAS and SAN picture first
  quiz: { question: string; options: string[]; answer: string; why: string }[];
  links: { title: string; url: string }[];
}

// Each lesson file has the id of its lab as its name.
const files = import.meta.glob<Lesson>("../lessons/*.md", { eager: true, import: "default" });
const lessonFor = (lab: Lab): Lesson | undefined => files[`../lessons/${lab.id}.md`];

export function LessonList() {
  useEffect(() => { document.title = "Lessons - SAN practice lab"; }, []);
  return (
    <div className="page">
      <h1>Lessons</h1>
      <p>One short page for each lab.</p>
      <ul className="labs">
        {labs.flatMap((lab) => {
          const lesson = lessonFor(lab);
          return lesson ? [
            <li key={lab.id}>
              <Link href={`/lesson/${lab.id}`} className="lab-row">
                <span className="lab-name"><strong>{lesson.title}</strong><span className="muted">For the lab: {lab.title}</span></span>
              </Link>
            </li>,
          ] : [];
        })}
      </ul>
    </div>
  );
}

export default function LessonPage({ lab }: { lab: Lab }) {
  const lesson = lessonFor(lab);
  useEffect(() => { document.title = `${lesson?.title ?? "Lesson"} - SAN practice lab`; }, [lesson]);
  if (!lesson) return <div className="page"><h1>This lab has no lesson yet</h1></div>;
  return (
    <article className="page reading">
      <h1>{lesson.title}</h1>
      {lesson.picture && <PathPicture />}
      <Prose text={lesson.body} />
      <h2>Quiz</h2>
      {lesson.quiz.map((q) => <Question key={q.question} {...q} />)}
      <h2>Official documentation</h2>
      <ul>{lesson.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a></li>)}</ul>
      <p><Link href={`/lab/${lab.id}`} className="button primary">Go to the lab: {lab.title}</Link></p>
    </article>
  );
}

function Question({ question, options, answer, why }: Lesson["quiz"][number]) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <fieldset>
      <legend>{question}</legend>
      {options.map((o) => (
        <label key={o}>
          <input type="radio" name={question} checked={picked === o} onChange={() => setPicked(o)} /> {o}
        </label>
      ))}
      <p aria-live="polite">
        {picked !== null && (picked === answer
          ? <><strong className="ok">Correct.</strong> {why}</>
          : <strong className="bad">Not quite. Try another answer.</strong>)}
      </p>
    </fieldset>
  );
}
