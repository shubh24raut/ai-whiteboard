import { DashboardBanner } from "@/components/custom/DashboardBanner";
import { EmptyState } from "@/components/custom/EmptyState";

function DashboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DashboardBanner />
      <EmptyState />
    </div>
  );
}

export default DashboardPage;
