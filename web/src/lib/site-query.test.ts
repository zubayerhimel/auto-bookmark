import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSiteQuery } from "./site-query";
import { parseSearchQuery } from "./search-query";

const TODAY = "2026-12-11";

test("explicit sites are taken as given", () => {
  assert.deepEqual(parseSiteQuery("site:github.com react"), { site: "github.com", rest: "react", candidate: null, type: null });
  assert.deepEqual(parseSiteQuery("react site:github"), { site: "github", rest: "react", candidate: null, type: null });
});

test("bare domains remove only the site phrase but still need a saved bookmark from that site", () => {
  const cases = [
    ["github.com", "github.com", ""],
    ["news.ycombinator.com/item?id=1", "news.ycombinator.com", ""],
    ["www.nytimes.com/…", "nytimes.com", ""],
    ["https://WWW.GitHub.com/react?tab=readme", "github.com", ""],
    ["react from github.com", "github.com", "react"],
    ["from https://github.com/react?tab=readme", "github.com", ""],
    ["from news.ycombinator.com/item?id=1", "news.ycombinator.com", ""],
    ["quotes from einstein github.com", "github.com", "quotes from einstein"],
  ];
  for (const [query, site, rest] of cases) {
    assert.deepEqual(parseSiteQuery(query), { site, rest, candidate: site, type: null }, query);
  }
  assert.equal(parseSiteQuery("next.js routing")?.candidate, "next.js");
});

test("from a word needs the caller to confirm a saved site", () => {
  assert.deepEqual(parseSiteQuery("react from github"), {
    site: "github", rest: "react", candidate: "github", type: null,
  });
  assert.deepEqual(parseSiteQuery("react videos from medium"), {
    site: "medium", rest: "react videos", candidate: "medium", type: null,
  });
  assert.equal(parseSiteQuery("quotes from einstein")?.candidate, "einstein");
  assert.equal(parseSiteQuery("notes from version1.2")?.candidate, "version1.2");
  for (const query of ["notes on react", "github", "x", "twitter", "youtube", "version 1.2"]) {
    assert.equal(parseSiteQuery(query), null, query);
  }
});

test("X and YouTube aliases are exact, and from still needs confirmation", () => {
  for (const word of ["x", "twitter", "x.com", "twitter.com"]) {
    assert.equal(parseSiteQuery(`from ${word}`)?.type, "tweet");
    assert.equal(parseSiteQuery(`site:${word}`)?.type, "tweet");
  }
  for (const word of ["youtube", "youtube.com", "youtu.be"]) {
    assert.equal(parseSiteQuery(`from ${word}`)?.type, "youtube");
    assert.equal(parseSiteQuery(`site:${word}`)?.type, "youtube");
  }
  assert.equal(parseSiteQuery("from x")?.candidate, "x");
  assert.equal(parseSiteQuery("from x?")?.rest, "");
  assert.equal(parseSiteQuery("from youtube")?.candidate, "youtube");
  assert.equal(parseSiteQuery("from xylophone")?.type, null);
  assert.equal(parseSiteQuery("from twittering")?.type, null);
});

test("dates run first, preserving site syntax and URL punctuation", () => {
  assert.equal(parseSearchQuery("from march", TODAY).site, null);
  assert.equal(parseSearchQuery("from march", TODAY).date?.from, "2026-03-01");
  const cases = [
    ["site:github.com last week", "github.com"], ["github.com last week", "github.com"],
    ["https://github.com/a?b=1 last week", "github.com"],
    ["from github last week", "github"], ["last week from github", "github"],
  ];
  for (const [query, site] of cases) {
    const parsed = parseSearchQuery(query, TODAY);
    assert.equal(parsed.site?.site, site, query);
    assert.equal(parsed.site?.rest, "", query);
    assert.equal(parsed.date?.label, "last week", query);
  }
  const unknown = parseSearchQuery("from einstein last week", TODAY);
  assert.equal(unknown.site?.candidate, "einstein");
  assert.equal(unknown.fallbackText, "einstein");
});
