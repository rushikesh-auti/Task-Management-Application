import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeRecurrenceInterval } from "./recurrence.js";

test("recurrence intervals must be positive integers", () => {
  assert.equal(normalizeRecurrenceInterval(2), 2);
  assert.equal(normalizeRecurrenceInterval("3"), 3);
  assert.equal(normalizeRecurrenceInterval(""), 1);
  assert.equal(normalizeRecurrenceInterval(0), 1);
  assert.equal(normalizeRecurrenceInterval(-1), 1);
  assert.equal(normalizeRecurrenceInterval(1.5), 1);
});
