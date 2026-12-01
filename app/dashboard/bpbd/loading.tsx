// app/dashboard/bpbd/loading.tsx
import { DashboardShellSkeleton } from "@/components/ui/PageSkeletons";

export default function BpbdLoading() {
  return (
    <DashboardShellSkeleton
      title="Memuat Dashboard Wilayah BPBD..."
      variant="overview"
      navCount={3}
    />
  );
}
