import { Suspense, type ReactNode } from "react";
import { AdminSidebarShell } from "@/components/admin/AdminSidebarShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-app-bg" />}>
      <AdminSidebarShell>{children}</AdminSidebarShell>
    </Suspense>
  );
}
