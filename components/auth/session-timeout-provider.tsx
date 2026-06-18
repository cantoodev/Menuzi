"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

const SESSION_TIMEOUT_MS = 8 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 1000;
const ACTIVITY_WRITE_THROTTLE_MS = 30 * 1000;

const LAST_ACTIVITY_KEY = "menuzi:last-activity-at";

const activityEvents = [
  "click",
  "keydown",
  "mousemove",
  "scroll",
  "touchstart",
  "visibilitychange",
];

function getNow() {
  return Date.now();
}

function getLastActivityAt() {
  if (typeof window === "undefined") return null;

  const value = window.localStorage.getItem(LAST_ACTIVITY_KEY);
  const parsedValue = Number(value);

  if (!value || Number.isNaN(parsedValue)) {
    return null;
  }

  return parsedValue;
}

function setLastActivityAt(value: number) {
  window.localStorage.setItem(LAST_ACTIVITY_KEY, String(value));
}

function shouldExpireSession() {
  const lastActivityAt = getLastActivityAt();

  if (!lastActivityAt) {
    setLastActivityAt(getNow());
    return false;
  }

  return getNow() - lastActivityAt >= SESSION_TIMEOUT_MS;
}

export function SessionTimeoutProvider() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let hasSignedOut = false;
    let lastWriteAt = 0;

    async function expireSession() {
      if (hasSignedOut) return;

      hasSignedOut = true;

      window.localStorage.removeItem(LAST_ACTIVITY_KEY);

      await supabase.auth.signOut();

      router.replace("/login?session=expired");
      router.refresh();
    }

    function checkSessionExpiration() {
      if (shouldExpireSession()) {
        void expireSession();
      }
    }

    function registerActivity() {
      if (document.visibilityState === "hidden") {
        return;
      }

      const now = getNow();

      if (now - lastWriteAt < ACTIVITY_WRITE_THROTTLE_MS) {
        return;
      }

      lastWriteAt = now;
      setLastActivityAt(now);
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== LAST_ACTIVITY_KEY) return;

      checkSessionExpiration();
    }

    checkSessionExpiration();
    registerActivity();

    const intervalId = window.setInterval(() => {
      checkSessionExpiration();
    }, CHECK_INTERVAL_MS);

    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, registerActivity, {
        passive: true,
      });
    });

    window.addEventListener("storage", handleStorage);

    return () => {
      window.clearInterval(intervalId);

      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, registerActivity);
      });

      window.removeEventListener("storage", handleStorage);
    };
  }, [router, supabase]);

  return null;
}