"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  Archive,
  LayoutGrid,
  Settings,
  Users,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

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
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import CreateNewBoardDialogue from "./CreateNewBoardDialogue";

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** No page yet: shown disabled with an "In development" label. */
  inDevelopment?: boolean;
};

const myBoards: NavItem[] = [
  { title: "All Files", url: "/dashboard", icon: LayoutGrid },
  {
    title: "Shared",
    url: "/dashboard/shared",
    icon: Users,
    inDevelopment: true,
  },
  {
    title: "Archived",
    url: "/dashboard/archived",
    icon: Archive,
    inDevelopment: true,
  },
];

const others: NavItem[] = [
  {
    title: "AI Helper",
    url: "/dashboard/ai-helper",
    icon: WandSparkles,
    inDevelopment: true,
  },
  {
    title: "Settings",
    url: "/dashboard/settings",
    icon: Settings,
    inDevelopment: true,
  },
];

function NavMenuItem({ item, count = 0 }: { item: NavItem; count?: number }) {
  const pathname = usePathname();

  if (item.inDevelopment) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton disabled>
          <item.icon />
          <span>{item.title}</span>
        </SidebarMenuButton>
        <SidebarMenuBadge className="text-muted-foreground">
          In development
        </SidebarMenuBadge>
      </SidebarMenuItem>
    );
  }

  const isActive =
    item.url === "/dashboard"
      ? pathname === item.url
      : pathname.startsWith(item.url);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        tooltip={item.title}
        render={<Link href={item.url} />}
      >
        <item.icon />
        <span>{item.title}</span>
      </SidebarMenuButton>
      {count > 0 && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

export function AppSidebar({ boardsCreated = 0 }: { boardsCreated?: number }) {
  const { user } = useUser();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 border-b">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-1 py-1">
          <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-indigo-500/20 to-sky-400/20 ring-1 ring-border">
            <Image src="/logo.svg" alt="Inkline" width={22} height={22} />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold">Inkline</span>
            <span className="text-xs text-muted-foreground">Free plan</span>
          </div>
        </Link>

        <CreateNewBoardDialogue />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wider">
            My Boards
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {myBoards.map((item) => (
                <NavMenuItem
                  key={item.url}
                  item={item}
                  count={item.url === "/dashboard" ? boardsCreated : 0}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator className="mx-3" />

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wider">
            Others
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {others.map((item) => (
                <NavMenuItem key={item.url} item={item} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3 border-t">
        <div className="flex items-center gap-2 px-1 pb-1">
          <UserButton />
          <div className="flex min-w-0 flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-medium">
              {user?.fullName ?? "Account"}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {user?.primaryEmailAddress?.emailAddress ?? ""}
            </span>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
