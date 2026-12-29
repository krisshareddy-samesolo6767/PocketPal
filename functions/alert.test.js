// Tests for the calculation. Run with: npm test

const test = require("node:test");
const assert = require("node:assert");
const { getMonth, getMonthRange, calculateAlert } = require("./alert");

function status(amounts, budget) {
    return calculateAlert(amounts, budget, "2026-12").status;
}

test("79% is ok", function () {
    assert.strictEqual(status([790], 1000), "ok");
});

test("just under 80% is still ok", function () {
    assert.strictEqual(status([799.99], 1000), "ok");
});

test("80% is warning", function () {
    assert.strictEqual(status([800], 1000), "warning");
});

test("100% is warning", function () {
    assert.strictEqual(status([1000], 1000), "warning");
});

test("over 100% is exceeded", function () {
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
