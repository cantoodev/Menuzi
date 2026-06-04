"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  X,
  XCircle,
} from "lucide-react";

type SubscriptionAlertIconName =
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "trial";

type SubscriptionAlertProps = {
  title: string;
  description: string;
  className: string;
  iconClassName: string;
  iconName: SubscriptionAlertIconName;
  storageKey: string;
};

function getIcon(iconName: SubscriptionAlertIconName) {
  if (iconName === "success") return CheckCircle2;
  if (iconName === "danger") return XCircle;
  if (iconName === "warning") return AlertTriangle;
  if (iconName === "trial") return Crown;

  return Clock;
}

export function SubscriptionAlert({
  title,
  description,
  className,
  iconClassName,
  iconName,
  storageKey,
}: SubscriptionAlertProps) {
  const Icon = getIcon(iconName);

  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const dismissedAlert = localStorage.getItem(storageKey);

    if (!dismissedAlert) {
      setIsVisible(true);
    }
  }, [storageKey]);

  function handleClose() {
    localStorage.setItem(storageKey, "true");
    setIsVisible(false);
  }

  if (!isVisible) {
    return null;
  }

  return (
    <div className={`mb-6 rounded-2xl border p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-neutral-950/40">
          <Icon className={`h-5 w-5 ${iconClassName}`} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>

          <p className="mt-1 text-sm leading-6 opacity-90">{description}</p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Fechar aviso"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}