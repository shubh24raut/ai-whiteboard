"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  Archive,
  LayoutGrid,
  Plus,
  Settings,
  Sparkles,
  Users,
  WandSparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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

const MAX_FREE_BOARDS = 3;

const myBoards = [
  { title: "All Files", url: "/dashboard", icon: LayoutGrid },
  { title: "Shared", url: "/dashboard/shared", icon: Users },
  { title: "Archived", url: "/dashboard/archived", icon: Archive },
];

const others = [
  { title: "AI Helper", url: "/dashboard/ai-helper", icon: WandSparkles },
  { title: "Settings", url: "/dashboard/settings", icon: Settings },
];

export function AppSidebar({ boardsCreated = 0 }: { boardsCreated?: number }) {
  const pathname = usePathname();
  const { user } = useUser();

  const isActive = (url: string) =>
    url === "/dashboard" ? pathname === url : pathname.startsWith(url);

  const used = Math.min(boardsCreated, MAX_FREE_BOARDS);
  const percent = (used / MAX_FREE_BOARDS) * 100;
  const atLimit = used >= MAX_FREE_BOARDS;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 border-b">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 px-1 py-1"
        >
          <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-indigo-500/20 to-sky-400/20 ring-1 ring-border">
            <Image src="/logo.svg" alt="WhizBoard" width={22} height={22} />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold">WhizBoard</span>
            <span className="text-xs text-muted-foreground">
              {atLimit ? "Free plan · full" : "Free plan"}
            </span>
          </div>
        </Link>

        <Button
          size="default"
          className="w-full justify-center gap-2 shadow-sm group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
        >
          <Plus className="size-4" />
          <span className="group-data-[collapsible=icon]:hidden">
            Create New Board
          </span>
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wider">
            My Boards
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {myBoards.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                    render={<Link href={item.url} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                  {item.url === "/dashboard" && used > 0 && (
                    <SidebarMenuBadge>{used}</SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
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
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                    render={<Link href={item.url} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3 border-t">
        <div className="rounded-xl border bg-sidebar-accent/40 p-3 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between text-sm font-medium">
            <span>Boards used</span>
            <span
              className={cn(
                "tabular-nums",
                atLimit ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {used} / {MAX_FREE_BOARDS}
            </span>
          </div>
          <Progress
            value={percent}
            className={cn(
              "mt-2 h-2",
              atLimit
                ? "**:data-[slot=progress-indicator]:bg-destructive"
                : used === MAX_FREE_BOARDS - 1 &&
                    "**:data-[slot=progress-indicator]:bg-amber-500",
            )}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {atLimit
              ? "You've hit the free limit."
              : `${MAX_FREE_BOARDS - used} board${
                  MAX_FREE_BOARDS - used === 1 ? "" : "s"
                } left on the free plan.`}
          </p>
          <Button size="sm" variant="outline" className="mt-3 w-full gap-1.5">
            <Sparkles className="size-3.5" />
            Upgrade to Pro
          </Button>
        </div>

        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />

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
