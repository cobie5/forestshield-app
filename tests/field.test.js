import test from "node:test";
import assert from "node:assert/strict";
import { directionsUrl, validPoint } from "../services/navigation.js";
import {
  taskStatus,
  taskGuide,
  coordinatorPending,
  taskTransitions,
} from "../services/assignment.js";
test("directions use reported coordinates and optional origin", () => {
  const dest = { lat: 8.95, lng: 125.54 };
  const url = new URL(directionsUrl(dest, { lat: 8.9, lng: 125.5 }, "walking"));
  assert.equal(url.searchParams.get("destination"), "8.95,125.54");
  assert.equal(url.searchParams.get("origin"), "8.9,125.5");
  assert.equal(url.searchParams.get("travelmode"), "walking");
  assert.equal(
    new URL(directionsUrl(dest, null)).searchParams.has("origin"),
    false,
  );
  assert.equal(directionsUrl({ lat: null, lng: 0 }, null), "");
  assert.equal(validPoint({ lat: 91, lng: 0 }), false);
});
test("task guidance and coordinator gate", () => {
  assert.equal(taskStatus({ status: "ASSIGNED" }), "PENDING");
  assert.equal(taskGuide.ACKNOWLEDGED.title, "Ready to investigate");
  assert.deepEqual(taskTransitions.ON_HOLD, ["ONGOING"]);
  assert.equal(
    coordinatorPending({
      status: "IN_PROGRESS",
      task_status: "ON_HOLD",
      visits: [{ outcome: "REFERRAL_REQUESTED" }],
    }),
    true,
  );
  assert.equal(
    coordinatorPending({
      status: "IN_PROGRESS",
      task_status: "ON_HOLD",
      visits: [{ outcome: "FOLLOW_UP" }],
    }),
    false,
  );
});
