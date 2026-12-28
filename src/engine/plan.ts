import { isName, isWwn } from "./zoning";

/** The planning sheet, exactly as typed. Members are separated by semicolons. */
export const PARTS = ["aliases", "zones", "configs"] as const;
export type Part = (typeof PARTS)[number];
export interface PlanRow {
  name: string;
  members: string;
}
export type Plan = Record<Part, PlanRow[]>;

export const emptyPlan = (): Plan => ({
  aliases: [{ name: "", members: "" }],
  zones: [{ name: "", members: "" }],
  configs: [{ name: "", members: "" }],
});

export const planMembers = (row: PlanRow): string[] => row.members.split(";").map((m) => m.trim()).filter(Boolean);

/** What is wrong with each row. Fields that are still empty are not a mistake yet. */
export function planProblems(plan: Plan): Record<Part, string[][]> {
  const names = PARTS.flatMap((part) => plan[part].map((r) => r.name.trim()));
  const wwpns = plan.aliases.flatMap(planMembers).map((w) => w.toLowerCase());
  const has = (part: Part, name: string) => plan[part].some((r) => r.name.trim() === name);

  const memberProblems = (part: Part, member: string): string[] => {
    if (part === "configs") return has("zones", member) ? [] : [`Zone ${member} is not in the plan.`];
    if (isWwn(member)) {
      const repeated = part === "aliases" && wwpns.filter((w) => w === member.toLowerCase()).length > 1;
      return repeated ? [`WWPN ${member} is listed twice.`] : [];
    }
    if (part === "aliases" || member.includes(":")) {
      const mac = member.split(/[:-]/).length === 6 ? " This has 6, so it looks like a MAC address." : "";
      return [`${member} is not a WWPN. A WWPN has 8 bytes.${mac}`];
    }
    return has("aliases", member) ? [] : [`Alias ${member} is not in the plan.`];
  };

  const check = (part: Part) =>
    plan[part].map((row) => {
      const name = row.name.trim();
      const members = planMembers(row);
      return [
        ...(name && !isName(name) ? ["Start the name with a letter, then use letters, digits and underscores."] : []),
        ...(name && names.filter((n) => n === name).length > 1 ? [`The name ${name} is used twice.`] : []),
        ...(part !== "aliases" && new Set(members).size < members.length ? ["A member is listed twice in this row."] : []),
        ...[...new Set(members)].flatMap((m) => memberProblems(part, m)),
      ];
    });
  return { aliases: check("aliases"), zones: check("zones"), configs: check("configs") };
}
