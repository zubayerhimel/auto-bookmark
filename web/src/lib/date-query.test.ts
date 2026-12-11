import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDateQuery } from "./date-query";

const TODAY = "2026-12-11";

test("date-only requests use calendar windows and drop request filler", () => {
  const cases = [
    ["yesterday", "2026-12-10", "2026-12-10"],
    ["today", TODAY, TODAY],
    ["day before yesterday", "2026-12-09", "2026-12-09"],
    ["last week", "2026-11-30", "2026-12-06"],
    ["this week", "2026-12-07", TODAY],
    ["last month", "2026-11-01", "2026-11-30"],
    ["this month", "2026-12-01", TODAY],
    ["this year", "2026-01-01", TODAY],
    ["last year", "2025-01-01", "2025-12-31"],
    ["what did I bookmark last week?", "2026-11-30", "2026-12-06"],
    ["Show me everything that was added YESTERDAY!", "2026-12-10", "2026-12-10"],
  ];
  for (const [query, from, to] of cases) {
    const parsed = parseDateQuery(query, TODAY);
    assert.ok(parsed, query);
    assert.deepEqual([parsed.from, parsed.to, parsed.rest], [from, to, ""], query);
  }
});

test("rolling windows include today; ago selects a single calendar period", () => {
  const cases = [
    ["past 3 days", "2026-12-09", TODAY],
    ["last 1 day", TODAY, TODAY],
    ["past week", "2026-12-05", TODAY],
    ["last 2 weeks", "2026-11-28", TODAY],
    ["past month", "2026-11-12", TODAY],
    ["past 2 months", "2026-10-12", TODAY],
    ["2 days ago", "2026-12-09", "2026-12-09"],
    ["2 weeks ago", "2026-11-23", "2026-11-29"],
    ["2 months ago", "2026-10-01", "2026-10-31"],
  ];
  for (const [query, from, to] of cases) {
    const parsed = parseDateQuery(query, TODAY);
    assert.ok(parsed, query);
    assert.deepEqual([parsed.from, parsed.to], [from, to], query);
  }
  assert.match(parseDateQuery("2 weeks ago", TODAY)!.label, /week of Nov 23, 2026/);
});

test("month and weekday names require a qualifier and select the most recent occurrence", () => {
  for (const query of ["in march", "during March 2026", "from Mar"]) {
    const parsed = parseDateQuery(query, TODAY);
    assert.deepEqual(parsed, { from: "2026-03-01", to: "2026-03-31", label: "in March 2026", rest: "" });
  }
  assert.equal(parseDateQuery("in december", "2026-01-05")!.from, "2025-12-01");
  assert.equal(parseDateQuery("since March", TODAY)!.to, TODAY);
  for (const query of ["on monday", "last Monday", "this Monday"]) {
    assert.equal(parseDateQuery(query, TODAY)!.from, "2026-12-07");
  }
  assert.equal(parseDateQuery("on friday", TODAY)!.from, "2026-12-04");
});

test("topical words survive while searches without a date phrase stay untouched", () => {
  assert.equal(parseDateQuery("react videos from last week", TODAY)!.rest, "react videos");
  assert.equal(parseDateQuery("what I saved about rust async yesterday?", TODAY)!.rest, "rust async");
  assert.equal(parseDateQuery("how to save money from last week", TODAY)!.rest, "how to save money");
  for (const query of ["march madness", "monday motivation", "rust async", "week", "month", "todayish", "last weekend"]) {
    assert.equal(parseDateQuery(query, TODAY), null, query);
  }
});

test("ISO dates are validated and before/after exclude the named day", () => {
  assert.deepEqual(parseDateQuery("2026-03-05", TODAY), {
    from: "2026-03-05", to: "2026-03-05", label: "on Mar 5, 2026", rest: "",
  });
  assert.equal(parseDateQuery("since 2026-03-05", TODAY)!.to, TODAY);
  assert.equal(parseDateQuery("before 2026-03-05", TODAY)!.to, "2026-03-04");
  assert.equal(parseDateQuery("after 2026-03-05", TODAY)!.from, "2026-03-06");
  for (const query of ["2026-02-30", "2026-13-05", "last 0 days", "past 999999999 months"]) {
    assert.equal(parseDateQuery(query, TODAY), null, query);
  }
});

test("date math crosses years and clamps rolling months in leap years", () => {
  assert.equal(parseDateQuery("yesterday", "2026-01-01")!.from, "2025-12-31");
  assert.equal(parseDateQuery("last month", "2026-01-01")!.from, "2025-12-01");
  assert.equal(parseDateQuery("past month", "2024-03-31")!.from, "2024-03-01");
  assert.equal(parseDateQuery("yesterday", "2024-03-01")!.from, "2024-02-29");
});
