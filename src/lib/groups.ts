/**
 * A "family" row is really any group that plays together: a family, or a team at work.
 * Families are stored as a surname ("Land" → "The Land Family"). A team is stored with its
 * group word at the end ("Marketing Team", "Night Shift Crew") and is shown as written.
 */
const GROUP_WORDS = [
  "family",
  "team",
  "crew",
  "group",
  "squad",
  "office",
  "department",
  "dept",
  "club",
  "class",
  "staff",
  "company",
  "friends",
  "gang",
];

export type GroupKind = "family" | "team";

export function groupKind(name: string): GroupKind {
  const last = name.trim().split(/\s+/).pop()?.toLowerCase() ?? "";
  if (last === "family") return "family";
  return GROUP_WORDS.includes(last) ? "team" : "family";
}

/** "Land" → "The Land Family"; "Marketing Team" → "Marketing Team"; "Smith Family" → "The Smith Family". */
export function groupDisplayName(name: string | null | undefined): string {
  const n = (name ?? "").trim();
  if (!n) return "";
  const last = n.split(/\s+/).pop()!.toLowerCase();
  if (last === "family") return /^the\s/i.test(n) ? n : `The ${n}`;
  if (GROUP_WORDS.includes(last)) return n;
  return `The ${n} Family`;
}

/** What to store when the host adds a group: teams get " Team" unless they already end in a group word. */
export function groupStoredName(raw: string, kind: GroupKind): string {
  const n = raw.trim().replace(/\s+/g, " ");
  if (kind === "family") return n.replace(/^the\s+/i, "").replace(/\s+family$/i, "");
  const last = n.split(" ").pop()!.toLowerCase();
  return GROUP_WORDS.includes(last) ? n : `${n} Team`.slice(0, 40);
}
