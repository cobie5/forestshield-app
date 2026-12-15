import test from "node:test";
import assert from "node:assert/strict";
import { workflow } from "../server/lib/workflow.js";
import { visibleData, cleanForm } from "../server/lib/access.js";
import { validateReview } from "../server/lib/review.js";
import { checklists } from "../services/inspection.js";
import { screen } from "../services/screen.js";

const form = {
  title: "Creek",
  category: "WASTE_DUMPING",
  description: "Bags",
  answer: "Plastic",
  confirmed: true,
  latitude: 8.95,
  longitude: 125.54,
  municipality: "Example",
};
const area = { ...form, name: "Example", radius: 15 };
const photos = [{ name: "example" }];
function demo() {
  const users = ["REPORTER", "COORDINATOR", "FIELD_PERSONNEL"].map(
    (role, n) => ({ role, id: ["r1", "a1", "f1"][n], office: 1 }),
  );
  const s = workflow({ users, area, incidents: [] });
  s.login = (id) => (s.user = users.find((u) => u.id === id));
  s.login("r1");
  return s;
}
test("screening routes outage, ambiguity, duplicates and no photo to review", () => {
  for (const result of [
    screen(form, photos, area, [], false),
    screen({ ...form, description: "Unsure" }, photos, area, []),
    screen(form, photos, area, [form]),
    screen(form, [], area, []),
  ])
    assert.equal(result.status, "UNDER_REVIEW");
});
test("correction keeps the case reference and appends history", () => {
  const s = demo();
  const i = s.submit({ ...form, answer: "Unknown" }, photos);
  const ref = i.reference_no;
  assert.equal(i.status, "UNDER_REVIEW");
  s.login("a1");
  s.transition(i, "NEEDS_CORRECTION", "Explain");
  s.login("r1");
  const corrected = s.submit(form, photos, i.id);
  assert.equal(corrected.reference_no, ref);
  assert.equal(corrected.status, "UNDER_REVIEW");
  assert.equal(corrected.history.length, 5);
});
for (const outcome of [
  "RESOLVED",
  "REFERRAL_REQUESTED",
  "NOT_OBSERVED",
  "COULD_NOT_ASSESS",
  "FOLLOW_UP",
]) {
  test(outcome + " respects office, scheduling and closure rights", () => {
    const s = demo();
    s.submit(form, []);
    const i = s.incidents[0];

    assert.throws(() => s.transition(i, "ACCEPTED"));
    s.login("a1");
    s.user.office = 2;

    assert.throws(() => s.transition(i, "ACCEPTED"));
    s.user.office = 1;
    s.transition(i, "ACCEPTED");
    s.assign(i, "f1", "Check site", "2025-01-01", "2025-01-02");
    s.login("f1");
    s.taskChange(i, "ACKNOWLEDGED");
    s.taskChange(i, "ONGOING");
    const time = "2025-01-01";
    s.recordVisit(i, {
      visited_at: time,
      access: outcome === "COULD_NOT_ASSESS" ? "UNSAFE" : "SAFE",
      site: "Creek",
      outcome,
      findings: "Bags",
      action: "Recorded",
      summary: "Checked site",
      referral_to: "Office",
      checks: Object.fromEntries(
        checklists[i.category].map((q) => [q, "NOT_ASSESSED"]),
      ),
      photos: ["INSPECTION", "RESOLUTION"].map((kind) => ({
        kind,
        caption: "Site",
        taken_at: time,
        url: "data:image/jpeg;base64,AA==",
      })),
    });
    assert.throws(() => s.disposition(i, "RESOLVED", "Reviewed"));
    if (outcome === "FOLLOW_UP") {
      assert.equal(i.status, "IN_PROGRESS");
      assert.throws(() => s.taskChange(i, "ONGOING"));
      s.login("a1");
      s.scheduleFollowUp(i, "2099-01-01", "2099-01-02");
      s.login("f1");
      s.taskChange(i, "ONGOING");
      assert.equal(i.task_status, "ONGOING");
    } else {
      assert.equal(i.status, "PENDING_DISPOSITION");
      s.login("a1");
      assert.throws(() => s.disposition(i, "RESOLVED", ""));
      s.disposition(i, "INSUFFICIENT_EVIDENCE", "Reviewed");
      assert.equal(i.status, "CLOSED");
    }
  });
}
test("review response must have structured evidence and only allowed values", () => {
  assert.throws(() => validateReview('{"match":"accepted"}'));
  assert.deepEqual(
    validateReview(
      '{"match":"unclear","summary":"No detail","questions":[],"decision":"ACCEPTED"}',
    ),
    { match: "unclear", summary: "No detail", questions: [] },
  );
});
test("reporter view excludes private notes, staff analysis and inspection images", () => {
  const s = demo();
  const i = s.submit(form, []);
  Object.assign(i, {
    ai: { summary: "internal" },
    instructions: "private",
    visits: [{ photos: [{}], summary: "Checked" }],
  });
  const item = visibleData(s).incidents[0];
  assert.equal(item.visits[0].summary, "Checked");
  assert.equal(item.visits[0].photos, undefined);
  assert.equal(item.instructions, undefined);
  assert.equal(item.ai, undefined);
});
test("form only accepts incident fields", () => {
  const f = {
    ...form,
    barangay: "River",
    assignee: "id",
    role: "ADMIN",
    status: "ACCEPTED",
  };
  assert.equal(cleanForm(f).role, undefined);
  assert.equal(cleanForm(f).status, undefined);
  assert.throws(() => cleanForm({ ...f, latitude: 91 }));
});

test("Other needs no extra answer and remains available for manual review", () => {
  const report = cleanForm({
    ...form,
    category: "OTHER",
    title: "Rock on the road",
    description: "A large rock is blocking one lane.",
    answer: undefined,
    barangay: "Example",
  });
  assert.equal(report.category, "OTHER");
  assert.equal(report.answer, "");
  assert.throws(() => cleanForm({ ...report, category: "FALLEN_TREE" }));
  assert.equal(demo().submit(report, []).status, "UNDER_REVIEW");
  assert.equal(
    screen(
      report,
      [{ name: "photo.jpg" }],
      {
        name: report.municipality,
        latitude: report.latitude,
        longitude: report.longitude,
        radius: 15,
      },
      [],
    ).status,
    "UNDER_REVIEW",
  );
  assert.ok(checklists.OTHER.length);
});
