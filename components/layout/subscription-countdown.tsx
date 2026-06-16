"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type CompanySubscription = {
  trial_ends_at: string | null;
  subscription_status: string | null;
};

export function SubscriptionCountdown() {
  const supabase = useMemo(() => createClient(), []);

  const [company, setCompany] = useState<CompanySubscription | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let active = true;

    const timeoutId = window.setTimeout(() => {
      async function loadSubscriptionData() {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active || !user) return;

        const { data: profileData } = await supabase
          .from("profiles")
          .select("company_id")
          .eq("id", user.id)
          .limit(1);

        if (!active) return;

        const companyId = profileData?.[0]?.company_id;

        if (!companyId) return;

        const { data: companyData } = await supabase
          .from("companies")
          .select("trial_ends_at, subscription_status")
          .eq("id", companyId)
          .limit(1);

        if (!active) return;

        setCompany(companyData?.[0] || null);
      }

      void loadSubscriptionData();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [supabase]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  if (!company) {
    return null;
  }

  const status = company.subscription_status;

  if (status === "active") {
    return (
      <Badge
        icon={CheckCircle2}
        label="Assinatura ativa"
        className="bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400"
      />
    );
  }

  if (status === "canceled") {
    return (
      <Badge
        icon={XCircle}
        label="Empresa cancelada"
        className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
      />
    );
  }

  if (status === "expired") {
    return (
      <Badge
        icon={AlertTriangle}
        label="Teste expirado"
        className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
      />
    );
  }

  if (!company.trial_ends_at) {
    return (
      <Badge
        icon={Crown}
        label="Teste grátis ativo"
        className="bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400"
      />
    );
  }

  const endDate = new Date(company.trial_ends_at);
  const diffMs = endDate.getTime() - now.getTime();

  if (diffMs <= 0) {
    return (
      <Badge
        icon={AlertTriangle}
        label="Teste expirado"
        className="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
      />
    );
  }

  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const label =
    days > 0
      ? `Teste grátis: ${days}d ${hours}h restantes`
      : `Teste grátis: ${hours}h ${minutes}min restantes`;

  const isEndingSoon = days <= 3;

  return (
    <Badge
      icon={isEndingSoon ? Clock : Crown}
      label={label}
      className={
        isEndingSoon
          ? "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400"
          : "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
      }
    />
  );
}

function Badge({
  icon: Icon,
  label,
  className,
}: {
  icon: LucideIcon;
  label: string;
  className: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium ${className}`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </div>
  );
}