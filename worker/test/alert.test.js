// Tests for the calculation. Run with: npm test

import test from "node:test";
import assert from "node:assert";
import { getMonth, getMonthRange, calculateAlert } from "../src/alert.js";

function status(amounts, budget) {
    return calculateAlert(amounts, budget, "2026-12").status;
}

test("RM500 budget: 395 ok, 400 and 500 warning, 501 exceeded", function () {
    assert.strictEqual(status([395], 500), "ok");
    assert.strictEqual(status([400], 500), "warning");
    assert.strictEqual(status([500], 500), "warning");
    assert.strictEqual(status([501], 500), "exceeded");
});

test("just under 80% is still ok", function () {
    assert.strictEqual(status([799.99], 1000), "ok");
});

test("just over 100% is exceeded", function () {
    assert.strictEqual(status([1000.01], 1000), "exceeded");
});

test("no expenses is ok", function () {
    assert.strictEqual(status([], 1000), "ok");
});

test("no budget set uses RM1000", function () {
    assert.strictEqual(status([799], undefined), "ok");
    assert.strictEqual(status([800], undefined), "warning");
    assert.strictEqual(status([1001], undefined), "exceeded");
});

test("decimal amounts add up exactly", function () {
    // 0.1 + 0.2 is not exactly 0.3 in normal JavaScript maths
    assert.strictEqual(status([0.1, 0.2], 0.3), "warning");
});

test("month follows Malaysia time", function () {
    // 31 Dec 4:30pm UTC is already 1 January in Malaysia
    assert.strictEqual(getMonth(new Date("2026-12-31T16:30:00Z")), "2027-01");
    assert.strictEqual(getMonth(new Date("2026-12-31T15:30:00Z")), "2026-12");
});

test("month range starts and ends at Malaysia midnight", function () {
    const range = getMonthRange(new Date("2026-12-15T00:00:00Z"));
    assert.strictEqual(range.start.toISOString(), "2026-11-30T16:00:00.000Z");
    assert.strictEqual(range.end.toISOString(), "2026-12-31T16:00:00.000Z");
});
