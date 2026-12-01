// app/warga/loading.tsx
import { DashboardShellSkeleton } from "@/components/ui/PageSkeletons";

export default function WargaLoading() {
  return (
    <DashboardShellSkeleton
      title="Memuat Dashboard Warga SIKAWAL..."
      variant="overview"
      navCount={5}
    />
  );
}
