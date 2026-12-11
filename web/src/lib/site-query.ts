export type SiteQuery = {
  site: string;
  rest: string;
  candidate: string | null;
  type: "tweet" | "youtube" | null;
};

function siteName(token: string) {
  return token.toLowerCase().replace(/^[a-z][a-z\d+.-]*:\/\//i, "")
    .replace(/^www\./, "").split(/[/:?#]/)[0].replace(/[.,!;)]+$/, "");
}

function result(query: string, match: RegExpExecArray, value: string, candidate: boolean): SiteQuery {
  const site = siteName(value);
  const type = ["x", "twitter", "x.com", "twitter.com"].includes(site) ? "tweet"
    : ["youtube", "youtube.com", "youtu.be"].includes(site) ? "youtube" : null;
  const rest = `${query.slice(0, match.index)} ${query.slice(match.index + match[0].length)}`.trim().replace(/\s+/g, " ");
  return { site, rest, candidate: candidate ? site : null, type };
}

/**
 * Only `site:` is taken as given. “from github” and bare names like “github.com” are candidates:
 * the caller checks the user's saved sites first, so topics like “next.js” stay normal search words.
 */
export function parseSiteQuery(query: string): SiteQuery | null {
  const explicit = /\bsite:([^\s]+)/i.exec(query);
  if (explicit && /^[a-z\d][a-z\d.-]*$/i.test(siteName(explicit[1]))) {
    return result(query, explicit, explicit[1], false);
  }
  const from = /\bfrom\s+([a-z\d][a-z\d.-]*)(?:[?!,;]+(?=\s|$))?(?=$|\s)/i.exec(query);
  const domain = /(?:^|(?<=\s))(?:from\s+)?((?:https?:\/\/)?(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?[.,!;]?)(?=$|\s)/i.exec(query);
  if (domain) return result(query, domain, domain[1], true);
  return from ? result(query, from, from[1], true) : null;
}
