// app/dashboard/rt/loading.tsx
import { DashboardShellSkeleton } from "@/components/ui/PageSkeletons";

export default function RtLoading() {
  return (
    <DashboardShellSkeleton
      title="Memuat Dashboard Pengurus RT..."
      variant="overview"
      navCount={4}
    />
  );
}
