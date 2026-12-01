// app/warga/periksa/loading.tsx
import { DashboardShellSkeleton } from "@/components/ui/PageSkeletons";

export default function PeriksaLoading() {
  return (
    <DashboardShellSkeleton
      title="Memuat Periksa Rumah Anda…"
      variant="form"
      navCount={5}
    />
  );
}
