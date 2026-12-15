import { categories } from "../../services/catalog.js";

export function visibleData({ user, users, area, incidents }) {
  const admin = user.role === "ADMIN";
  const staff = admin || user.role === "COORDINATOR";
  return {
    user: {
      ...user,
      office: 1,
      admin,
      role: admin ? "COORDINATOR" : user.role,
    },
    area,
    users: users.filter((x) => x.id || admin).map((x) => ({ ...x, office: 1 })),
    incidents: incidents.map((i) => {
      if (staff) return i;
      const { ai, flags, ...item } = i;
      if (user.role === "FIELD_PERSONNEL" && user.id === i.assignee)
        return item;
      const {
        instructions,
        assignee,
        task_history,
        visits,
        history,
        ...report
      } = item;
      return {
        ...report,
        history: history.map(({ status, date, reason }) => ({
          status,
          date,
          reason: status === "ASSIGNED" ? "" : reason,
        })),
        visits: visits?.map(({ outcome, summary, visited_at }) => ({
          outcome,
          summary,
          visited_at,
        })),
      };
    }),
  };
}
export function cleanForm(f) {
  const { latitude, longitude, category, confirmed } = f;
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    confirmed !== true ||
    !categories.includes(category)
  )
    throw Error("Check category and map pin.");
  const out = { latitude, longitude, confirmed, category };
  for (const key of [
    "title",
    "answer",
    "description",
    "barangay",
    "municipality",
    "location_description",
    "occurred_at",
  ]) {
    const value = f[key] ?? "";
    if (
      typeof value !== "string" ||
      value.length > 4000 ||
      (!value.trim() &&
        !["location_description", "occurred_at"].includes(key) &&
        !(key === "answer" && category === "OTHER"))
    )
      throw Error("Check report details and length.");
    out[key] = value.trim();
  }
  return out;
}
