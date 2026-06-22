import type { ReactNode } from "react";

import { AdminSidebar } from "@/components/admin/admin-sidebar";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-72">
        <div className="min-h-screen pt-16 lg:pt-0">{children}</div>
      </div>
    </div>
  );
}
