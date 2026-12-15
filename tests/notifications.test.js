import test from "node:test";
import assert from "node:assert/strict";
import {
  actionNotification,
  reportNotifications,
} from "../services/notifications.js";

test("confirmed actions have an appropriate message", () => {
  assert.equal(
    actionNotification("submit", undefined, []),
    "Report submitted.",
  );
  assert.equal(
    actionNotification("submit", { id: "i" }, []),
    "Report updated and sent for review.",
  );
  assert.equal(
    actionNotification("transition", {}, ["NEEDS_CORRECTION"]),
    "Correction requested.",
  );
  assert.equal(actionNotification("load", null, []), undefined);
});

test("background updates distinguish new assignments from existing records", () => {
  const old = {
    id: "i",
    title: "Road blockage",
    status: "ASSIGNED",
    assignee: "a",
  };
  const fieldUser = { id: "f", role: "FIELD_PERSONNEL" };
  assert.deepEqual(
    reportNotifications([old], [{ ...old, assignee: "f" }], fieldUser),
    ["New field assignment: Road blockage"],
  );
  assert.deepEqual(reportNotifications([old], [old], fieldUser), []);
  assert.deepEqual(
    reportNotifications([old], [{ ...old, status: "CLOSED" }], {
      role: "REPORTER",
    }),
    ["Road blockage: Closed."],
  );
});
