import { LEARNING_AREA_LABELS } from "@/lib/constants/enum-labels";

/**
 * The key one End of Terms subject is compared by across schools (spec 4.3).
 *
 * Each school edits its own subject list, so "the same subject" is decided
 * here, in one place:
 * 1. A seeded default carries `TermSubject.legacyArea`: that area is the key,
 *    however the school renamed the row.
 * 2. A School Head-created subject has no area. Its folded name is the key,
 *    unless the name is one of a learning area's known names
 *    (`AREA_NAMES`): then it joins that area, so a school-made "Filipino"
 *    or "Mathematics" is one column with the seeded subject (owner
 *    2026-12-16; before, every school-made subject stood apart).
 * 3. A legacy grade row with no `termSubjectId` uses `TermGrade.subject`.
 */
export type SubjectSource = {
  legacyArea: string | null;
  name: string | null;
  legacySubject: string | null;
};

/** Lower-cased, single-spaced, no spaces around "/", "-" or "&", no trailing period. */
function foldName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*([/&-])\s*/g, "$1")
    .replace(/\.+$/, "");
}

/**
 * The names a school may give a learning area's subject, folded. Araling
 * Panlipunan and Makabansa are one column (owner 2026-12-16): Grades 1 to 3
 * take Makabansa where the higher grades take Araling Panlipunan.
 */
const AREA_NAMES: Readonly<Record<string, readonly string[]>> = {
  FILIPINO: ["filipino"],
  ENGLISH: ["english"],
  MATHEMATICS: ["math", "mathematics", "maths"],
  SCIENCE: ["science"],
  ARALING_PANLIPUNAN: [
    "araling panlipunan",
    "araling panlipunan (ap)",
    "ap",
    "makabansa",
    "araling panlipunan/makabansa",
    "makabansa/araling panlipunan",
    "araling panlipunan-makabansa",
    "araling panlipunan (makabansa)",
  ],
  EDUKASYON_SA_PAGPAPAKATAO: [
    "gmrc",
    "values education",
    "values",
    "gmrc/values education",
    "gmrc-values education",
    "edukasyon sa pagpapakatao",
    "edukasyon sa pagpapakatao (esp)",
    "esp",
  ],
  MAPEH: ["mapeh"],
  TLE: ["tle", "epp", "tle/epp", "epp/tle", "tle-epp", "tle/creative technology and research"],
};

const AREA_BY_NAME = new Map<string, string>(
  Object.entries(AREA_NAMES).flatMap(([area, names]) => names.map((name) => [name, area] as const))
);

/**
 * School-made subjects with no learning area that are one subject under
 * several names (owner 2026-12-16): each folded name maps to the canonical
 * folded name, and the column is labelled `NAME_LABELS`.
 */
const NAME_ALIASES: Readonly<Record<string, readonly string[]>> = {
  entrepreneurship: ["entrepreneur", "entrepreneurship"],
  icf: ["icf", "icf 7", "icf 8", "icf 9", "icf 10"],
  "technical drawing": ["tech draw", "technical drawing"],
  tve: [
    "tve",
    "tve exploratory",
    "tve/specialization/discipline",
    "tve/tle",
    "tve/tle/specialization/discipline",
  ],
};

const CANONICAL_BY_NAME = new Map<string, string>(
  Object.entries(NAME_ALIASES).flatMap(([canonical, names]) =>
    names.map((name) => [name, canonical] as const)
  )
);

const NAME_LABELS: Readonly<Record<string, string>> = {
  "name:entrepreneurship": "Entrepreneurship",
  "name:icf": "ICF",
  "name:technical drawing": "Technical Drawing",
  "name:tve": "TVE",
};

/** The column label of each learning area on the summary, naming every subject it holds. */
const AREA_SUMMARY_LABELS: Readonly<Record<string, string>> = {
  MATHEMATICS: "Mathematics",
  ARALING_PANLIPUNAN: "Araling Panlipunan / Makabansa",
  EDUKASYON_SA_PAGPAPAKATAO: "GMRC / Values Education",
  TLE: "TLE / EPP",
};

export function subjectKey(source: SubjectSource): string | null {
  if (source.legacyArea) return `area:${source.legacyArea}`;
  const folded = foldName(source.name ?? "");
  if (folded) {
    const area = AREA_BY_NAME.get(folded);
    return area ? `area:${area}` : `name:${CANONICAL_BY_NAME.get(folded) ?? folded}`;
  }
  if (source.legacySubject) return `area:${source.legacySubject}`;
  return null;
}

/**
 * Display name for a subject key: the area's summary label for an area key,
 * otherwise the most common spelling seen (ties: alphabetical).
 */
export function subjectLabel(key: string, spellings: ReadonlyMap<string, number>): string {
  if (key.startsWith("area:")) {
    const area = key.slice("area:".length);
    return (
      AREA_SUMMARY_LABELS[area] ??
      LEARNING_AREA_LABELS[area as keyof typeof LEARNING_AREA_LABELS] ??
      area
    );
  }
  const fixed = NAME_LABELS[key];
  if (fixed) return fixed;
  let best: string | null = null;
  let bestCount = -1;
  for (const [spelling, count] of spellings) {
    if (count > bestCount || (count === bestCount && best !== null && spelling < best)) {
      best = spelling;
      bestCount = count;
    }
  }
  return best ?? key.slice("name:".length);
}

/**
 * The End of Terms subject order across grades (owner 2026-12-10). One list
 * that agrees with every grade's own order: Grade 2 and 3 end at Makabansa,
 * Grade 4 to 6 end at MAPEH. Grade 1's own subjects come first.
 */
const SUBJECT_ORDER: readonly (readonly string[])[] = [
  ["reading and literacy"],
  ["language"],
  ["filipino"],
  ["english"],
  ["math", "mathematics"],
  ["science"],
  ["araling panlipunan", "araling panlipunan (ap)", "araling panlipunan/makabansa", "araling panlipunan / makabansa"],
  ["gmrc", "gmrc/values education", "gmrc / values education", "values education", "edukasyon sa pagpapakatao", "esp"],
  ["makabansa"],
  ["tle", "epp", "tle/epp", "tle / epp"],
  ["mapeh"],
];

/** Sort order for two subject labels: the owner's list first, then A to Z. */
export function compareSubjectLabels(a: string, b: string): number {
  const rank = (label: string) => {
    const name = label.trim().replace(/\s+/g, " ").toLowerCase();
    const i = SUBJECT_ORDER.findIndex((names) => names.includes(name));
    return i === -1 ? SUBJECT_ORDER.length : i;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}
