export const categories = [
  "TREE_CUTTING",
  "WASTE_DUMPING",
  "FALLEN_TREE",
  "FIRE_HAZARD",
  "OTHER",
];
export const label = (s) =>
  s === "COULD_NOT_ASSESS"
    ? "Unsafe / blocked access"
    : s === "ACCEPTED"
      ? "Accepted for investigation"
      : String(s || "Unrated")
          .toLowerCase()
          .replaceAll("_", " ")
          .replace(/^./, (c) => c.toUpperCase());

export const roleLabel = (role) =>
  ({
    ADMIN: "Admin",
    COORDINATOR: "Admin",
    FIELD_PERSONNEL: "Field Reporter",
    REPORTER: "Reporter",
  })[role] || label(role);
