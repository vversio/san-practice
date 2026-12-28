import { compareLogs, type Logs } from "../engine/log";

const FILES = ["before", "after"] as const;

interface Props {
  id: string;
  hidden: boolean;
  logs: Logs;
  recording: keyof Logs | null;
  locked: boolean; // the before log can no longer be made again
  onRecord(file: keyof Logs | null): void;
}

/** Stands in for PuTTY's session log and a file comparison tool. */
export function LogPanel({ id, hidden, logs, recording, locked, onRecord }: Props) {
  const only = compareLogs(logs);
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="panel" hidden={hidden}>
      <p>PuTTY can write everything a terminal shows to a file. While a recording runs here, the switch tab does the same.</p>
      {FILES.map((file) => (
        <section key={file} aria-label={`${file}.log`}>
          <h2>{file}.log</h2>
          <div className="log-file">
            <button type="button" disabled={file === "before" && locked} onClick={() => onRecord(recording === file ? null : file)}>
              {recording === file ? "Stop recording" : logs[file] ? `Replace ${file}.log` : `Record ${file}.log`}
            </button>
            <span className="muted">
              {recording === file ? "Recording. Run your commands on the switch tab." : logs[file] ? `${logs[file].trimEnd().split("\n").length} lines` : "Empty"}
            </span>
          </div>
          {logs[file] && <details><summary>Show {file}.log</summary><pre tabIndex={0}>{logs[file]}</pre></details>}
        </section>
      ))}
      {logs.before && logs.after && (
        <section aria-label="Comparison">
          <h2>Comparison</h2>
          {FILES.map((file) => (
            <div key={file}>
              <h3>Only in {file}.log</h3>
              {only[file] ? <pre tabIndex={0}>{only[file]}</pre> : <p>Nothing.</p>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
