import React from "react";

import { AppSidebar } from "@/components/custom/AppSidebar";
import { ThemeToggle } from "@/components/custom/ThemeToggle";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getSharedBoards } from "@/lib/getSharedBoards";
import { getUserBoards } from "@/lib/getUserBoards";
import { UserButton } from "@clerk/nextjs";

async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [boards, shared] = await Promise.all([
    getUserBoards(),
    getSharedBoards(),
  ]);
  const archived = boards.filter((b) => b.archivedAt).length;

  return (
    <SidebarProvider>
      <AppSidebar
        counts={{
          "/dashboard": boards.length - archived,
          "/dashboard/shared": shared.length,
          "/dashboard/archived": archived,
        }}
      />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <div className="flex w-full items-center justify-between">
            <SidebarTrigger className="-ml-1" />
            {/* <span className="text-sm font-medium">Dashboard</span> */}
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <UserButton />
            </div>
          </div>
        </header>
        <div className="flex-1 p-4 sm:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default DashboardLayout;
