export const taskStatuses = [
  "PENDING",
  "ACKNOWLEDGED",
  "ONGOING",
  "ON_HOLD",
  "COMPLETED",
];
export const taskStatus = (i) =>
  ["RESOLVED", "REFERRED", "CLOSED_UNSUBSTANTIATED"].includes(i.status)
    ? "COMPLETED"
    : i.task_status || (i.status === "IN_PROGRESS" ? "ONGOING" : "PENDING");
export const taskTransitions = {
  PENDING: ["ACKNOWLEDGED"],
  ACKNOWLEDGED: ["ONGOING", "ON_HOLD"],
  ONGOING: ["ON_HOLD"],
  ON_HOLD: ["ONGOING"],
  COMPLETED: [],
};
export const overdue = (i, now = Date.now()) =>
  !!i.due_at && Date.parse(i.due_at) < now && taskStatus(i) !== "COMPLETED";
export const taskGuide = {
  PENDING: {
    title: "Awaiting acceptance",
    description:
      "Accept the assignment to confirm that you received it. This does not mean work has started.",
  },
  ACKNOWLEDGED: {
    title: "Ready to investigate",
    description:
      "Review the instructions and directions. Start investigation when you begin work.",
  },
  ONGOING: {
    title: "Investigation ongoing",
    description:
      "Complete the site inspection, assessment, actions and evidence. Pause only if you cannot continue.",
  },
  ON_HOLD: {
    title: "Work paused",
    description:
      "The incident remains open. Resume when you are ready and it is safe to continue.",
  },
  COMPLETED: {
    title: "Assignment completed",
    description:
      "The assignment has concluded. Review the recorded findings and outcome below.",
  },
};
export const coordinatorPending = (i) =>
  taskStatus(i) === "ON_HOLD" &&
  [
    "RESOLVED",
    "COULD_NOT_ASSESS",
    "REFERRAL_REQUESTED",
    "NOT_OBSERVED",
  ].includes(i.visits?.at(-1)?.outcome);
