export const checklists = {
  TREE_CUTTING: [
    "Recent cutting signs visible",
    "Cut trees or stumps observed",
    "Activity ongoing",
    "Surrounding vegetation affected",
  ],
  WASTE_DUMPING: [
    "Waste present",
    "Waste near water",
    "Potential hazardous material visible",
    "Collection needed",
  ],
  FALLEN_TREE: [
    "Pathway obstructed",
    "Structures affected",
    "Public safety risk",
    "Clearing needed",
  ],
  FIRE_HAZARD: [
    "Burn marks visible",
    "Combustible material present",
    "Vegetation at risk",
    "Referral needed",
  ],
  OTHER: [
    "Reported issue visible",
    "Pathway or road obstructed",
    "Public safety risk",
  ],
};
export const outcomes = [
  "RESOLVED",
  "FOLLOW_UP",
  "REFERRAL_REQUESTED",
  "NOT_OBSERVED",
  "COULD_NOT_ASSESS",
];
export function validateVisit(v, category) {
  const required = (x) => typeof x === "string" && x.trim().length > 0;
  if (
    !["SAFE", "UNSAFE", "INACCESSIBLE"].includes(v.access) ||
    !required(v.site) ||
    !Number.isFinite(Date.parse(v.visited_at)) ||
    Date.parse(v.visited_at) > Date.now()
  )
    throw Error("Enter a valid visit time, site and access condition.");
  if (
    !outcomes.includes(v.outcome) ||
    !required(v.findings) ||
    !required(v.action) ||
    !required(v.summary)
  )
    throw Error(
      "Complete findings, actions, outcome and reporter-facing summary.",
    );
  if (
    (checklists[category] || []).some(
      (q) => !["YES", "NO", "NOT_ASSESSED"].includes(v.checks?.[q]),
    )
  )
    throw Error(
      "Answer every checklist item, including Not assessed where appropriate.",
    );
  if ((v.access !== "SAFE") !== (v.outcome === "COULD_NOT_ASSESS"))
    throw Error("Match the outcome to site access.");
  if (
    v.outcome === "RESOLVED" &&
    (!v.photos?.some((p) => p.kind === "INSPECTION") ||
      !v.photos?.some((p) => p.kind === "RESOLUTION"))
  )
    throw Error(
      "Resolution requires both inspection and resolution photographs.",
    );
  if (
    v.outcome === "FOLLOW_UP" &&
    v.follow_up_at &&
    (!Number.isFinite(Date.parse(v.follow_up_at)) ||
      Date.parse(v.follow_up_at) <= Date.now())
  )
    throw Error("Set a future follow-up date.");
  if (v.outcome === "REFERRAL_REQUESTED" && !required(v.referral_to))
    throw Error("Specify the recommended receiving organization.");
  if (
    v.photos?.some(
      (p) =>
        !required(p.caption) ||
        !Number.isFinite(Date.parse(p.taken_at)) ||
        Date.parse(p.taken_at) > Date.now() ||
        !["INSPECTION", "RESOLUTION"].includes(p.kind) ||
        !/^data:image\/(jpeg|png|webp);base64,/.test(p.url),
    )
  )
    throw Error("Every photograph needs a caption and valid capture time.");
}
