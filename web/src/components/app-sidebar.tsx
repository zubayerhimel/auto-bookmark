"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryStates } from "nuqs";
import { Suspense } from "react";
import { BookOpenIcon, FileUpIcon, HashIcon, KeyRoundIcon, LibraryIcon, PuzzleIcon, SearchIcon, StarIcon, TagsIcon } from "lucide-react";
import { UserButton } from "@clerk/nextjs";
import { openCommandPalette, PaletteShortcut } from "@/components/command-palette";
import { LegalLinks } from "@/components/legal-page";
import { LogoMark } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { libraryHref, libraryParams } from "@/lib/search-params";

type Cat = { id: string; name: string; slug: string; color: string; count: number };
type Props = { categories: Cat[]; total: number; uncategorized: number; unread: number; favorites: number };

function useCloseOnNavigate() {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

function useActiveKey() {
  const pathname = usePathname();
  const [{ category, tag, view, favorites }] = useQueryStates({
    category: libraryParams.category,
    tag: libraryParams.tag,
    view: libraryParams.view,
    favorites: libraryParams.favorites,
  });
  if (pathname !== "/library") return null;
  if (category) return category;
  if (tag) return null;
  if (favorites) return "favorites";
  return view === "unread" ? "unread" : "all";
}

/** The chosen order follows you between views, like a reading preference. */
function useSort() {
  const [{ sort }] = useQueryStates({ sort: libraryParams.sort });
  return sort;
}

function ViewMenu({ total, unread, favorites }: Pick<Props, "total" | "unread" | "favorites">) {
  const active = useActiveKey();
  const close = useCloseOnNavigate();
  const sort = useSort();
  const items = [
    { key: "all", href: libraryHref("/library", { sort }), label: "All bookmarks", count: total, Icon: LibraryIcon },
    { key: "unread", href: libraryHref("/library", { view: "unread", sort }), label: "To read", count: unread, Icon: BookOpenIcon },
    { key: "favorites", href: libraryHref("/library", { favorites: true, sort }), label: "Favorites", count: favorites, Icon: StarIcon },
  ];
  return (
    <SidebarMenu>
      {items.map(({ key, href, label, count, Icon }) => (
        <SidebarMenuItem key={key}>
          <SidebarMenuButton asChild isActive={active === key}>
            <Link href={href} onClick={close} aria-current={active === key ? "page" : undefined}>
              <Icon />
              <span>{label}</span>
            </Link>
          </SidebarMenuButton>
          {count > 0 ? <SidebarMenuBadge>{count}</SidebarMenuBadge> : null}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function CategoryMenu({ categories, uncategorized }: Props) {
  const active = useActiveKey();
  const close = useCloseOnNavigate();
  const sort = useSort();

  const items = [
    ...categories.map((c) => ({
      key: c.slug,
      href: libraryHref("/library", { category: c.slug, sort }),
      label: c.name,
      count: c.count,
      color: c.color,
    })),
    ...(uncategorized > 0
      ? [{ key: "uncategorized", href: libraryHref("/library", { category: "uncategorized", sort }), label: "Uncategorized", count: uncategorized, color: "var(--ink-faint)" }]
      : []),
  ];

  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.key}>
          <SidebarMenuButton asChild isActive={active === item.key}>
            <Link href={item.href} onClick={close} aria-current={active === item.key ? "page" : undefined}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: item.color }} />
              <span>{item.label}</span>
            </Link>
          </SidebarMenuButton>
          <SidebarMenuBadge>{item.count}</SidebarMenuBadge>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function MenuFallback({ count }: { count: number }) {
  return (
    <SidebarMenu>
      {Array.from({ length: count }, (_, i) => (
        <SidebarMenuItem key={i}>
          <SidebarMenuSkeleton />
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function AppSidebar(props: Props) {
  const pathname = usePathname();
  const close = useCloseOnNavigate();

  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link href="/library" onClick={close}>
                <LogoMark />
                <span className="text-base font-bold tracking-tight">Auto Bookmark</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => {
                close();
                openCommandPalette();
              }}
              className="text-muted-foreground"
            >
              <SearchIcon />
              <span>Search and jump</span>
              <PaletteShortcut className="ml-auto" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <Suspense fallback={<MenuFallback count={3} />}>
              <ViewMenu total={props.total} unread={props.unread} favorites={props.favorites} />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
        {props.categories.length || props.uncategorized ? (
          <SidebarGroup className="pt-0">
            <SidebarGroupLabel>Categories</SidebarGroupLabel>
            <SidebarGroupContent>
              <Suspense fallback={<MenuFallback count={props.categories.length} />}>
                <CategoryMenu {...props} />
              </Suspense>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
      <SidebarSeparator />
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/categories"}>
              <Link href="/categories" onClick={close}>
                <TagsIcon />
                <span>Manage categories</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/tags"}>
              <Link href="/tags" onClick={close}>
                <HashIcon />
                <span>Tags</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/import"}>
              <Link href="/import" onClick={close}>
                <FileUpIcon />
                <span>Import bookmarks</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/extension"}>
              <Link href="/extension" onClick={close}>
                <PuzzleIcon />
                <span>Browser extension</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/settings"}>
              <Link href="/settings" onClick={close}>
                <KeyRoundIcon />
                <span>AI settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="flex min-h-10 items-center gap-2 px-2 pt-1">
          <div className="min-w-0 flex-1">
            <UserButton showName />
          </div>
          <ThemeToggle />
        </div>
        <LegalLinks className="gap-3 px-2 text-xs text-ink-faint" />
      </SidebarFooter>
    </Sidebar>
  );
}
