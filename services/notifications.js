import { label } from "./catalog.js";

const success = {
  analyze: "AI review saved.",
  assign: "Field Reporter assigned.",
  recordVisit: "Field visit submitted.",
  provision: "Account role saved.",
  configure: "Service area updated.",
  scheduleFollowUp: "Follow-up visit scheduled.",
  disposition: "Report closed.",
  update: "Field update saved.",
};
const decisions = {
  ACCEPTED: "Report accepted for investigation.",
  NEEDS_CORRECTION: "Correction requested.",
  NOT_ACCEPTED: "Report declined.",
};
const taskChanges = {
  ACKNOWLEDGED: "Assignment accepted.",
  ONGOING: "Investigation is in progress.",
  ON_HOLD: "Field work paused.",
};

export function actionNotification(action, report, args) {
  if (action === "submit")
    return report ? "Report updated and sent for review." : "Report submitted.";
  if (action === "transition") return decisions[args?.[0]];
  if (action === "taskChange") return taskChanges[args?.[0]];
  return success[action];
}

export function reportNotifications(previous, current, user) {
  if (!user) return [];
  const oldById = new Map(previous.map((report) => [report.id, report]));
  const staff = user.role === "COORDINATOR" || user.role === "ADMIN";
  const messages = [];
  for (const report of current) {
    const old = oldById.get(report.id);
    const name = report.title || report.reference_no || "Report";
    if (
      user.role === "FIELD_PERSONNEL" &&
      report.assignee === user.id &&
      old?.assignee !== user.id
    ) {
      messages.push(`New field assignment: ${name}`);
    } else if (staff && !old && report.status === "UNDER_REVIEW") {
      messages.push(`New report to review: ${name}`);
    } else if (old && old.status !== report.status) {
      messages.push(`${name}: ${label(report.status)}.`);
    } else if (
      old &&
      user.role === "FIELD_PERSONNEL" &&
      report.assignee === user.id &&
      report.scheduled_at &&
      old.scheduled_at !== report.scheduled_at
    ) {
      messages.push(`Visit schedule updated: ${name}`);
    }
  }
  return messages.length > 3
    ? [`${messages.length} report updates are ready in your workspace.`]
    : messages;
}
