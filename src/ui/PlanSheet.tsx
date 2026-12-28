import { PARTS, planProblems, type Part, type Plan, type PlanRow } from "../engine/plan";

const TABLES: Record<Part, { title: string; one: string; members: string }> = {
  aliases: { title: "Aliases", one: "alias", members: "WWPN" },
  zones: { title: "Zones", one: "zone", members: "Members, with ; between them" },
  configs: { title: "Configs", one: "config", members: "Zones, with ; between them" },
};

interface Props {
  id: string;
  hidden: boolean;
  plan: Plan;
  onChange(plan: Plan): void;
}

/** The planning sheet. It points out mistakes, but never writes commands. */
export function PlanSheet({ id, hidden, plan, onChange }: Props) {
  const problems = planProblems(plan);
  const setRows = (part: Part, rows: PlanRow[]) => onChange({ ...plan, [part]: rows });

  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="panel" hidden={hidden}>
      <p>Write the plan here before you touch the switch. The sheet points out mistakes as you type.</p>
      {PARTS.map((part) => {
        const { title, one, members } = TABLES[part];
        const rows = plan[part];
        return (
          <section key={part} aria-label={title}>
            <h2>{title}</h2>
            <table>
              <thead><tr><th scope="col">Name</th><th scope="col">{members}</th><td /></tr></thead>
              {rows.map((row, i) => {
                const found = problems[part][i]!;
                const input = (field: keyof PlanRow, label: string) => (
                  <td>
                    <input
                      type="text" autoComplete="off" spellCheck={false} value={row[field]} aria-label={`${label}, ${one} ${i + 1}`}
                      aria-invalid={found.length > 0} aria-describedby={found.length ? `${id}-${part}-${i}` : undefined}
                      onChange={(e) => setRows(part, rows.map((r, n) => (n === i ? { ...r, [field]: e.target.value } : r)))}
                    />
                  </td>
                );
                return (
                  <tbody key={i}>
                    <tr>
                      {input("name", "Name")}
                      {input("members", members.split(",")[0]!)}
                      <td>
                        <button type="button" aria-label={`Remove ${one} ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows(part, rows.filter((_, n) => n !== i))}>
                          Remove
                        </button>
                      </td>
                    </tr>
                    {found.length > 0 && <tr><td colSpan={3} id={`${id}-${part}-${i}`} className="bad">{found.join(" ")}</td></tr>}
                  </tbody>
                );
              })}
            </table>
            <button type="button" onClick={() => setRows(part, [...rows, { name: "", members: "" }])}>Add {one}</button>
          </section>
        );
      })}
    </div>
  );
}
