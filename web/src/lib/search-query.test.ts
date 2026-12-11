import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeLike, mergeResults, parseSearchQuery, type SearchWhen } from "./search-query";

const TODAY = "2026-12-11";

test("date chips use the same calendar windows and typed dates win", () => {
  const cases: [SearchWhen, string][] = [
    ["today", TODAY], ["yesterday", "2026-12-10"], ["this-week", "2026-12-07"], ["this-month", "2026-12-01"],
  ];
  for (const [when, from] of cases) {
    const parsed = parseSearchQuery("react", TODAY, when);
    assert.equal(parsed.date?.from, from);
    assert.equal(parsed.text, "react");
    assert.equal(parseSearchQuery("react last month", TODAY, when).date?.label, "last month");
  }
  const parsed = parseSearchQuery("site:github.com", TODAY, "yesterday");
  assert.equal(parsed.site?.rest, "");
  assert.equal(parsed.date?.label, "yesterday");
});

test("smart ranking wins, but instant-only hits stay at the end without duplicates", () => {
  const smart = [{ id: "b", score: 2 }, { id: "a", score: 1 }];
  const quick = [{ id: "a", score: 99 }, { id: "c", score: 99 }, { id: "c", score: 98 }];
  assert.deepEqual(mergeResults(smart, quick), [...smart, quick[1]]);
  assert.deepEqual(mergeResults([], quick), [quick[0], quick[1]]);
  assert.deepEqual(mergeResults(smart, []), smart);
  assert.equal(quick.length, 3);
});

test("instant search treats SQL wildcard characters literally", () => {
  assert.equal(escapeLike("100%_done\\ok"), "100\\%\\_done\\\\ok");
});
