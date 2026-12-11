export type DateQuery = { from: string; to: string; label: string; rest: string };

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_PATTERN = MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join("|");
const PHRASE = new RegExp(
  `\\b(?:day before yesterday|today|yesterday|(?:past|last)\\s+\\d+\\s+(?:days?|weeks?|months?)|` +
  `\\d+\\s+(?:days?|weeks?|months?)\\s+ago|(?:this|last|past)\\s+(?:week|month|year)|` +
  `(?:in|during|from|since)\\s+(?:${MONTH_PATTERN})(?:\\s+\\d{4})?|` +
  `(?:on|last|this)\\s+(?:${WEEKDAYS.join("|")})|(?:(?:on|since|before|after)\\s+)?\\d{4}-\\d{2}-\\d{2})\\b`,
  "i",
);
const FILLER = new Set(
  "about what did do have has i save saved bookmark bookmarked bookmarks show me my all the things thing stuff links link from that were was added everything find get please on in during since of for had a an to".split(" "),
);

function date(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? d : null;
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function days(d: Date, count: number) {
  const result = new Date(d);
  result.setUTCDate(result.getUTCDate() + count);
  return result;
}

function monthStart(d: Date, offset = 0) {
  const result = new Date(d);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + offset);
  return result;
}

function months(d: Date, count: number) {
  const start = monthStart(d, count);
  start.setUTCDate(Math.min(d.getUTCDate(), days(monthStart(start, 1), -1).getUTCDate()));
  return start;
}

function friendlyDate(d: Date) {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

/** Calendar weeks start Monday; “N units ago” selects that one day, week, or month. */
export function parseDateQuery(query: string, today: string, preserveSites = false): DateQuery | null {
  const now = date(today);
  const match = PHRASE.exec(query);
  if (!now || !match) return null;
  const phrase = match[0].toLowerCase().replace(/\s+/g, " ");
  let from = now;
  let to = now;
  let label = phrase;
  const weekStart = days(now, -((now.getUTCDay() + 6) % 7));
  const numeric = /^(?:(past|last) )?(\d+) (day|week|month)s?( ago)?$/.exec(phrase);
  const namedMonth = /^(in|during|from|since) ([a-z]+)(?: (\d{4}))?$/.exec(phrase);
  const weekday = /^(on|last|this) ([a-z]+)$/.exec(phrase);
  const exact = /^(?:(on|since|before|after) )?(\d{4}-\d{2}-\d{2})$/.exec(phrase);

  if (exact) {
    const value = date(exact[2]);
    if (!value) return null;
    from = to = value;
    label = `on ${friendlyDate(value)}`;
    if (exact[1] === "since") {
      to = now;
      label = `since ${friendlyDate(value)}`;
    } else if (exact[1] === "before") {
      from = date("0001-01-01")!;
      to = days(value, -1);
      label = `before ${friendlyDate(value)}`;
    } else if (exact[1] === "after") {
      from = days(value, 1);
      to = date("9999-12-31")!;
      label = `after ${friendlyDate(value)}`;
    }
  } else if (numeric) {
    const count = Number(numeric[2]);
    if (count < 1 || count > 10_000) return null;
    const unit = numeric[3];
    if (numeric[4]) {
      from = unit === "day" ? days(now, -count) : unit === "week" ? days(weekStart, -count * 7) : monthStart(now, -count);
      to = unit === "day" ? from : unit === "week" ? days(from, 6) : days(monthStart(from, 1), -1);
      label = unit === "day" ? `on ${friendlyDate(from)}` : `in the ${unit} of ${friendlyDate(from)}`;
    } else {
      from = unit === "month" ? days(months(now, -count), 1) : days(now, -(count * (unit === "week" ? 7 : 1) - 1));
      label = `in the past ${count} ${unit}${count === 1 ? "" : "s"}`;
    }
  } else if (namedMonth) {
    const month = MONTHS.findIndex((m) => m.toLowerCase().startsWith(namedMonth[2]));
    if (month < 0) return null;
    const year = namedMonth[3] ? Number(namedMonth[3]) : now.getUTCFullYear() - (month > now.getUTCMonth() ? 1 : 0);
    from = date(`${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-01`)!;
    if (!from) return null;
    to = namedMonth[1] === "since" ? now : days(monthStart(from, 1), -1);
    label = `${namedMonth[1] === "since" ? "since" : "in"} ${MONTHS[month]} ${year}`;
  } else if (weekday && WEEKDAYS.some((d) => d.toLowerCase() === weekday[2])) {
    const day = WEEKDAYS.findIndex((d) => d.toLowerCase() === weekday[2]);
    from = to = days(now, -((now.getUTCDay() - day + 7) % 7 || 7));
    label = `on ${WEEKDAYS[day]}, ${friendlyDate(from)}`;
  } else if (phrase === "yesterday" || phrase === "day before yesterday") {
    from = to = days(now, phrase === "yesterday" ? -1 : -2);
  } else if (phrase === "this week") {
    from = weekStart;
  } else if (phrase === "last week") {
    from = days(weekStart, -7);
    to = days(weekStart, -1);
  } else if (phrase === "past week") {
    from = days(now, -6);
    label = "in the past 7 days";
  } else if (phrase === "this month") {
    from = monthStart(now);
  } else if (phrase === "last month") {
    from = monthStart(now, -1);
    to = days(monthStart(now), -1);
  } else if (phrase === "past month") {
    from = days(months(now, -1), 1);
    label = "in the past month";
  } else if (phrase.endsWith("year")) {
    from = date(`${now.getUTCFullYear() - (phrase === "last year" ? 1 : 0)}-01-01`)!;
    if (phrase === "last year") to = days(date(`${now.getUTCFullYear()}-01-01`)!, -1);
    if (phrase === "past year") {
      from = days(months(now, -12), 1);
      label = "in the past year";
    }
  }

  const words = `${query.slice(0, match.index)} ${query.slice(match.index + match[0].length)}`
    .trim()
    .split(/\s+/)
    .flatMap((word) => preserveSites && /^(?:site:|(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:[/:?#]|$))/i.test(word)
      ? [word] : word.replace(/[?!,;:]/g, " ").split(/\s+/))
    .filter(Boolean);
  // Only trim filler at the edges, so words inside the topic ("how to save money") stay.
  const isFiller = (word: string) => FILLER.has(word.toLowerCase().replace(/^\.+|\.+$/g, ""));
  let start = 0;
  let end = words.length;
  while (start < end && isFiller(words[start])) {
    // Keep a possible site phrase for the site parser, but still trim a trailing “from”.
    if (preserveSites && words[start].toLowerCase() === "from" && start + 1 < end && !isFiller(words[start + 1])) break;
    start++;
  }
  while (end > start && isFiller(words[end - 1])) end--;
  const rest = words.slice(start, end).join(" ").replace(/^[\s.]+|[\s.]+$/g, "");
  return { from: iso(from), to: iso(to), label, rest };
}
