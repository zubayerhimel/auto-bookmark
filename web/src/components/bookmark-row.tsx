import Link from "next/link";
import { CheckIcon, Link2OffIcon } from "lucide-react";
import type { BookmarkListItem } from "@/lib/bookmarks";
import { hostOf, timeAgo, TYPE_LABEL } from "@/lib/format";
import { libraryHref } from "@/lib/search-params";
import { BookmarkMenu, BookmarkMenuButton, type BookmarkMenuProps } from "./bookmark-menu";
import { FavoriteButton } from "./favorite-button";
import { Highlight } from "./highlight";
import { IntentLink } from "./intent-link";
import { RowRibbon } from "./row-ribbon";
import { Thumb } from "./thumb";
import { TypeIcon } from "./type-icon";

type Item = Omit<BookmarkListItem, "createdAt" | "readAt" | "favoritedAt" | "readMinutes"> & {
  createdAt: Date | string;
  readAt: Date | string | null;
  favoritedAt?: Date | string | null;
  readMinutes?: number | null;
};

function previewOf(item: Item) {
  if (item.type === "youtube") {
    const id = item.url.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/)?.[1];
    if (id) return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  }
  return item.imageUrl;
}

/** One saved item: a sheet with its category ribbon hanging from the top edge. */
export function BookmarkRow({
  item,
  id,
  active = false,
  terms,
  showUnread = true,
  selection,
  menu,
}: {
  item: Item;
  id?: string;
  active?: boolean;
  terms?: string[];
  /** Off on the To read list, where every card is unread anyway. */
  showUnread?: boolean;
  /** In select mode, clicking the card toggles it instead of opening it. */
  selection?: { selected: boolean; onToggle: (range: boolean) => void };
  /** Gives the card a right-click menu and a "⋯" button with its actions. */
  menu?: BookmarkMenuProps;
}) {
  const busy = item.status === "pending" || item.status === "processing";
  const filing = item.status === "ready" && !item.categoryId && !item.categoryLocked;
  const failed = item.status === "failed";
  const color = failed ? "var(--danger)" : (item.categoryColor ?? "var(--rule)");
  const title = item.title || hostOf(item.url);
  const blurb = item.summary || item.description;
  const preview = previewOf(item);
  const unread = showUnread && !item.readAt && item.status === "ready";

  const card = (
    <li
      id={id}
      role={id ? "row" : undefined}
      aria-selected={id ? active : undefined}
      aria-label={id ? title : undefined}
      data-active={active || undefined}
      data-selected={selection?.selected || undefined}
      className="group relative rounded-2xl border border-rule bg-card transition-[border-color,box-shadow] duration-150 ease-out hover:border-ink/25 data-selected:border-action data-selected:ring-1 data-selected:ring-action data-[state=open]:border-ink/25 data-[active=true]:border-ink/25 data-[active=true]:ring-1 data-[active=true]:ring-ink/15 data-[active=true]:transition-none"
    >
      {/* The ribbon sits a little tucked under the top edge and pulls down on hover. */}
      <span aria-hidden className="pointer-events-none absolute -top-px left-4 h-11 w-2.5 overflow-hidden sm:left-5">
        <RowRibbon
          busy={busy || filing}
          color={color}
          className="h-full w-full -translate-y-1.5 transition-[translate] duration-200 ease-out group-hover:translate-y-0 motion-reduce:transition-none"
        />
      </span>
      <div role={id ? "gridcell" : undefined} className="flex gap-5 py-4 pr-4 pl-10 sm:pr-4 sm:pl-12">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="category-label truncate text-xs font-semibold" style={{ "--label": busy || filing ? "var(--ink-faint)" : color } as React.CSSProperties}>
              {busy
                ? "Reading and summarizing…"
                : failed
                  ? "Couldn't process this one"
                  : filing
                    ? "Choosing a category…"
                    : (item.categoryName ?? "Uncategorized")}
            </p>
            <span className="-my-1 flex shrink-0 items-center gap-1">
              <time dateTime={new Date(item.createdAt).toISOString()} className="text-xs text-ink-faint tabular-nums">
                {timeAgo(item.createdAt)}
              </time>
              <FavoriteButton
                id={item.id}
                favorite={!!item.favoritedAt}
                compact
                className={menu ? undefined : "-mr-1.5"}
                onChange={menu ? (on) => menu.onApplied([item.id], { kind: on ? "favorite" : "unfavorite" }) : undefined}
              />
              {menu ? <BookmarkMenuButton className="-mr-1.5" /> : null}
            </span>
          </div>
          <h3 className="mt-1 text-[1.0625rem] leading-snug font-semibold text-pretty break-words">
            <IntentLink
              href={`/library/${item.id}`}
              className="rounded-sm transition-colors duration-150 ease-out after:absolute after:inset-0 after:rounded-2xl after:content-[''] hover:text-action focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              <Highlight text={title} terms={terms} />
            </IntentLink>
          </h3>
          {failed && item.error ? (
            <p className="mt-1 line-clamp-2 text-sm break-words text-destructive">{item.error}</p>
          ) : blurb ? (
            <p className="mt-1 line-clamp-2 max-w-[68ch] text-sm leading-[1.55] text-ink-soft">
              <Highlight text={blurb} terms={terms} />
            </p>
          ) : null}
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-ink-soft" title={TYPE_LABEL[item.type]}>
              <TypeIcon type={item.type} />
              <span className="truncate">
                {item.type === "web" ? (item.siteName ?? hostOf(item.url)) : TYPE_LABEL[item.type]}
              </span>
            </span>
            {item.author && item.type !== "web" ? <span className="truncate">{item.author}</span> : null}
            {item.readMinutes ? <span className="tabular-nums">{item.readMinutes} min read</span> : null}
            {item.linkStatus === "dead" ? (
              <span className="inline-flex items-center gap-1 font-medium text-danger" title="The original page is gone; the saved copy is still here.">
                <Link2OffIcon aria-hidden className="size-3.5" />
                Link dead
              </span>
            ) : null}
            {unread ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-action">
                <span aria-hidden className="size-1.5 rounded-full bg-current" />
                To read
              </span>
            ) : null}
            {item.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag}
                href={libraryHref("/library", { tag })}
                className="relative rounded-sm transition-colors duration-150 ease-out hover:text-action focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                #<Highlight text={tag} terms={terms} />
              </Link>
            ))}
          </p>
        </div>
        {preview ? <Thumb src={preview} className="hidden aspect-[16/10] w-32 shrink-0 self-start sm:block" /> : null}
        {selection ? (
          <span
            aria-hidden
            className="grid size-5 shrink-0 place-items-center self-center rounded-md border border-ink/30 bg-card text-action-foreground transition-colors duration-150 ease-out group-data-selected:border-action group-data-selected:bg-action"
          >
            <CheckIcon className="size-3.5 scale-75 opacity-0 transition-[opacity,scale] duration-150 ease-out group-data-selected:scale-100 group-data-selected:opacity-100" />
          </span>
        ) : null}
      </div>
      {selection ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={selection.selected}
          aria-label={`Select ${title}`}
          onClick={(e) => selection.onToggle(e.shiftKey)}
          className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        />
      ) : null}
    </li>
  );

  if (!menu) return card;
  return (
    <BookmarkMenu
      {...menu}
      disabled={!!selection}
      item={{
        id: item.id,
        url: item.url,
        title,
        read: !!item.readAt,
        favorite: !!item.favoritedAt,
        categoryId: item.categoryId,
      }}
    >
      {card}
    </BookmarkMenu>
  );
}

/** The list the cards stack in. */
export const bookmarkListClass = "flex flex-col gap-2.5";
