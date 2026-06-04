"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { canAccessRoute, type PlanType } from "@/lib/plans";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";

type PlanGuardProps = {
  planType: PlanType;
  companyPlan: CompanyPlanData | null;
  children: React.ReactNode;
};

export function PlanGuard({
  planType,
  companyPlan,
  children,
}: PlanGuardProps) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === "/upgrade" || pathname.startsWith("/upgrade/")) {
      return;
    }

    if (!companyPlan) {
      router.replace(`/upgrade?from=${encodeURIComponent(pathname)}`);
      return;
    }

    const access = getCompanyPlanAccess(companyPlan);

    if (access.isBlocked) {
      router.replace(`/upgrade?from=${encodeURIComponent(pathname)}`);
      return;
    }

    if (
      access.subscriptionStatus === "expired" ||
      access.subscriptionStatus === "canceled"
    ) {
      router.replace(`/upgrade?from=${encodeURIComponent(pathname)}`);
      return;
    }

    if (access.isTrialExpired && access.subscriptionStatus !== "active") {
      router.replace(`/upgrade?from=${encodeURIComponent(pathname)}`);
      return;
    }

    const effectivePlanType: PlanType = access.hasProAccess ? "pro" : planType;

    const canAccess = canAccessRoute(effectivePlanType, pathname);

    if (!canAccess) {
      router.replace(`/upgrade?from=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, planType, companyPlan, router]);

  return <>{children}</>;
}