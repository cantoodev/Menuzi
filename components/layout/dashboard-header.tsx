"use client";

import { useEffect, useState } from "react";
import { Menu } from "lucide-react";

import { SubscriptionCountdown } from "@/components/layout/subscription-countdown";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarContent } from "@/components/layout/dashboard-sidebar";
import type { PlanType } from "@/lib/plans";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type DashboardHeaderProps = {
  planType: PlanType;
  planLabel: string;
};

export function DashboardHeader({ planType, planLabel }: DashboardHeaderProps) {
  const supabase = createClient();

  const [companyName, setCompanyName] = useState("Meu Restaurante");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function getCompanyName() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      return;
    }

    const companyId = profileData?.[0]?.company_id;

    if (!companyId) return;

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select("name")
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      return;
    }

    const currentCompanyName = companyData?.[0]?.name;

    if (currentCompanyName) {
      setCompanyName(currentCompanyName);
    }
  }

  useEffect(() => {
    getCompanyName();
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-200/50 bg-neutral-50/70 px-4 py-3 backdrop-blur-md backdrop-saturate-150 supports-backdrop-filter:bg-neutral-50/60 dark:border-neutral-800/50 dark:bg-neutral-950/70 dark:supports-backdrop-filter:bg-neutral-950/60 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200 lg:hidden dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800">
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>

            <SheetContent
              side="left"
              className="w-72 border-neutral-200 bg-white p-0 dark:border-neutral-800 dark:bg-neutral-950"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Menu lateral</SheetTitle>
              </SheetHeader>

              <SidebarContent
                onNavigate={() => setMobileMenuOpen(false)}
                planType={planType}
                planLabel={planLabel}
              />
            </SheetContent>
          </Sheet>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
              {companyName}
            </p>

            <p className="hidden text-xs text-neutral-500 dark:text-neutral-400 sm:block">
              Painel administrativo
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <SubscriptionCountdown />
          <ThemeToggle />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}