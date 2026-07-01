"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Bell, CheckCheck, Menu } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { SubscriptionCountdown } from "@/components/layout/subscription-countdown";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarContent } from "@/components/layout/dashboard-sidebar";
import { CashStatusHeader } from "@/components/layout/cash-status-header";
import type { PlanType } from "@/lib/plans";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type DashboardHeaderProps = {
  planType: PlanType;
  planLabel: string;
};

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

type CompanyHeaderData = {
  name: string | null;
  logo_url: string | null;
};

const ORDER_ALERT_SOUND_STORAGE_KEY = "menuzi-order-alert-sound-enabled";

function formatNotificationDate(value: string) {
  const date = new Date(value);

  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getCompanyInitials(value: string) {
  const words = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (words.length === 0) return "M";

  return words
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function playAlertPattern(audioContext: AudioContext) {
  const startAt = audioContext.currentTime + 0.03;

  const beeps = [
    { offset: 0, frequency: 880, duration: 0.22 },
    { offset: 0.32, frequency: 880, duration: 0.22 },
    { offset: 0.64, frequency: 1108, duration: 0.28 },
  ];

  beeps.forEach((beep) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const beepStart = startAt + beep.offset;
    const beepEnd = beepStart + beep.duration;

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(beep.frequency, beepStart);

    gain.gain.setValueAtTime(0.0001, beepStart);
    gain.gain.exponentialRampToValueAtTime(0.28, beepStart + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, beepEnd);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(beepStart);
    oscillator.stop(beepEnd + 0.03);
  });
}

export function DashboardHeader({ planType, planLabel }: DashboardHeaderProps) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const pathname = usePathname();
  const realtimeId = useId().replaceAll(":", "");

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioUnlockedRef = useRef(false);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("Meu Restaurante");
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [cashStatusRefreshKey, setCashStatusRefreshKey] = useState(0);

  const unreadCount = useMemo(() => {
    return notifications.filter((notification) => !notification.read_at).length;
  }, [notifications]);

  const companyInitials = useMemo(() => {
    return getCompanyInitials(companyName);
  }, [companyName]);

  const loadNotifications = useCallback(
    async (currentCompanyId: string) => {
      setLoadingNotifications(true);

      const { data, error } = await supabase
        .from("notifications")
        .select("id, type, title, message, href, read_at, created_at")
        .eq("company_id", currentCompanyId)
        .order("created_at", { ascending: false })
        .limit(8);

      if (!error) {
        setNotifications((data || []) as NotificationItem[]);
      }

      setLoadingNotifications(false);
    },
    [supabase],
  );

  const getAudioContext = useCallback(() => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioContextClass) return null;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
      }

      if (audioContextRef.current.state === "suspended") {
        void audioContextRef.current
          .resume()
          .then(() => {
            audioUnlockedRef.current = true;
          })
          .catch(() => {
            audioUnlockedRef.current = false;
          });
      } else {
        audioUnlockedRef.current = true;
      }

      return audioContextRef.current;
    } catch {
      return null;
    }
  }, []);

  const playNewOrderSound = useCallback(() => {
    const soundPreference = window.localStorage.getItem(
      ORDER_ALERT_SOUND_STORAGE_KEY,
    );

    if (soundPreference === "false") return;

    try {
      const audioContext = getAudioContext();

      if (!audioContext) return;

      playAlertPattern(audioContext);
    } catch {
      // Mantém silencioso caso o navegador bloqueie áudio.
    }
  }, [getAudioContext]);

  const unlockOrderAlertSound = useCallback(() => {
    const soundPreference = window.localStorage.getItem(
      ORDER_ALERT_SOUND_STORAGE_KEY,
    );

    if (soundPreference === "false" || audioUnlockedRef.current) return;

    getAudioContext();
  }, [getAudioContext]);

  const refreshCashStatusHeader = useCallback(() => {
    setCashStatusRefreshKey((currentValue) => currentValue + 1);
  }, []);

  async function handleNotificationClick(notification: NotificationItem) {
    if (!notification.read_at) {
      const readAt = new Date().toISOString();

      setNotifications((currentNotifications) =>
        currentNotifications.map((currentNotification) =>
          currentNotification.id === notification.id
            ? { ...currentNotification, read_at: readAt }
            : currentNotification,
        ),
      );

      await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .eq("id", notification.id);
    }

    setNotificationsOpen(false);

    if (notification.href) {
      router.push(notification.href);
    }
  }

  async function handleMarkAllAsRead() {
    if (!companyId || unreadCount === 0) return;

    const readAt = new Date().toISOString();

    setNotifications((currentNotifications) =>
      currentNotifications.map((notification) => ({
        ...notification,
        read_at: notification.read_at || readAt,
      })),
    );

    await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("company_id", companyId)
      .is("read_at", null);
  }

  useEffect(() => {
    const storedPreference = window.localStorage.getItem(
      ORDER_ALERT_SOUND_STORAGE_KEY,
    );

    if (storedPreference === null) {
      window.localStorage.setItem(ORDER_ALERT_SOUND_STORAGE_KEY, "true");
    }

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "touchstart",
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, unlockOrderAlertSound, {
        once: true,
        passive: true,
      });
    });

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, unlockOrderAlertSound);
      });
    };
  }, [unlockOrderAlertSound]);

  useEffect(() => {
    let active = true;

    const timeoutId = window.setTimeout(() => {
      async function loadCompanyData() {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active || !user) return;

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("company_id")
          .eq("id", user.id)
          .limit(1);

        if (!active || profileError) return;

        const currentCompanyId = profileData?.[0]?.company_id;

        if (!currentCompanyId) return;

        setCompanyId(currentCompanyId);
        await loadNotifications(currentCompanyId);

        if (!active) return;

        const { data: companyData, error: companyError } = await supabase
          .from("companies")
          .select("name, logo_url")
          .eq("id", currentCompanyId)
          .limit(1);

        if (!active || companyError) return;

        const currentCompany = (companyData?.[0] ||
          null) as CompanyHeaderData | null;

        if (currentCompany?.name) {
          setCompanyName(currentCompany.name);
        }

        setCompanyLogoUrl(currentCompany?.logo_url || null);
      }

      void loadCompanyData();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [loadNotifications, supabase]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`menuzi-notifications-header-${companyId}-${realtimeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `company_id=eq.${companyId}`,
        },
        async (payload) => {
          if (!active) return;

          const isOrderPage = pathname?.startsWith("/pedidos");
          const isKitchenPage = pathname?.startsWith("/cozinha");

          if (
            payload.eventType === "INSERT" &&
            !isOrderPage &&
            !isKitchenPage
          ) {
            playNewOrderSound();
          }

          await loadNotifications(companyId);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [
    companyId,
    loadNotifications,
    pathname,
    playNewOrderSound,
    realtimeId,
    supabase,
  ]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`menuzi-cash-status-header-${companyId}-${realtimeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cash_registers",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          if (!active) return;

          refreshCashStatusHeader();
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, realtimeId, refreshCashStatusHeader, supabase]);

  useEffect(() => {
    function handleFocus() {
      refreshCashStatusHeader();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refreshCashStatusHeader();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshCashStatusHeader]);

  return (
    <header className="mx-auto w-full max-w-5xl">
      <div className="flex min-h-16 items-center justify-between gap-3 rounded-[1.75rem] border border-white/80 bg-white/55 px-4 py-3 shadow-xl shadow-neutral-950/10 backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 dark:border-white/10 dark:bg-neutral-950/55 dark:shadow-black/30 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200 lg:hidden dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                aria-label="Abrir menu lateral"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>

            <SheetContent
              side="left"
              className="w-72 border-neutral-200 bg-white p-0 dark:border-neutral-800 dark:bg-neutral-950"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Menu lateral</SheetTitle>
                <SheetDescription>
                  Navegação principal do painel administrativo do Menuzi.
                </SheetDescription>
              </SheetHeader>

              <SidebarContent
                onNavigate={() => setMobileMenuOpen(false)}
                planType={planType}
                planLabel={planLabel}
              />
            </SheetContent>
          </Sheet>

          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950 text-sm font-bold text-white shadow-sm dark:border-neutral-800 dark:bg-neutral-50 dark:text-neutral-950">
            {companyLogoUrl ? (
              <Image
                src={companyLogoUrl}
                alt={`Logo ${companyName}`}
                fill
                sizes="44px"
                className="object-cover"
                unoptimized
              />
            ) : (
              <span>{companyInitials}</span>
            )}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-neutral-950 dark:text-neutral-50">
              {companyName}
            </p>

            <p className="hidden text-xs text-neutral-500 dark:text-neutral-400 sm:block">
              Painel administrativo
            </p>
          </div>
        </div>

        <div className="hidden min-w-0 flex-1 justify-center md:flex">
          <SubscriptionCountdown />
        </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <CashStatusHeader key={cashStatusRefreshKey} />
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setNotificationsOpen((currentValue) => !currentValue)
              }
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
              title="Notificações"
              aria-label="Abrir notificações"
            >
              <Bell className="h-4 w-4" />

              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-neutral-950">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <>
                <button
                  type="button"
                  aria-label="Fechar notificações"
                  onClick={() => setNotificationsOpen(false)}
                  className="fixed inset-0 z-40 cursor-default bg-transparent md:hidden"
                />

                <div className="fixed inset-x-3 top-[5.25rem] z-50 max-h-[calc(100vh-6rem)] overflow-hidden rounded-[1.5rem] border border-neutral-200 bg-white shadow-2xl shadow-neutral-950/20 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-black/40 md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-[min(22rem,calc(100vw-2rem))] md:max-h-none md:rounded-2xl md:shadow-xl md:shadow-neutral-950/10 md:dark:shadow-black/30">
                  <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-neutral-950 dark:text-neutral-50">
                        Notificações
                      </p>

                      <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                        {unreadCount > 0
                          ? `${unreadCount} não lida(s)`
                          : "Tudo em dia"}
                      </p>
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllAsRead}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-neutral-100 px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Ler tudo
                      </button>
                    )}
                  </div>

                  <div className="max-h-[calc(100vh-12rem)] overflow-y-auto overscroll-contain md:max-h-96">
                    {loadingNotifications ? (
                      <div className="px-4 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                        Carregando notificações...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                        Nenhuma notificação por enquanto.
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                        {notifications.map((notification) => (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() => handleNotificationClick(notification)}
                            className="flex w-full gap-3 px-4 py-3 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-800/70"
                          >
                            <span
                              className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                                notification.read_at
                                  ? "bg-neutral-300 dark:bg-neutral-700"
                                  : "bg-orange-500"
                              }`}
                            />

                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                {notification.title}
                              </span>

                              {notification.message && (
                                <span className="mt-1 line-clamp-2 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                                  {notification.message}
                                </span>
                              )}

                              <span className="mt-1 block text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                                {formatNotificationDate(
                                  notification.created_at,
                                )}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <ThemeToggle />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}