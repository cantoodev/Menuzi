import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, Clock, ShoppingBag } from "lucide-react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";

type AuthShellProps = {
  title: string;
  description: string;
  sideTitle: string;
  sideDescription: string;
  footerText: string;
  footerLinkText: string;
  footerLinkHref: string;
  children: ReactNode;
  visualSrc?: string;
  visualAlt?: string;
};

const LOGIN_VISUAL_SRC = "/auth/login-visual.png";
const REGISTER_VISUAL_SRC = "/auth/register-visual.png";

function getDefaultVisualSrc({
  footerLinkHref,
  title,
}: {
  footerLinkHref: string;
  title: string;
}) {
  const normalizedTitle = title.toLowerCase();

  if (
    footerLinkHref === "/login" ||
    normalizedTitle.includes("crie") ||
    normalizedTitle.includes("cadastro")
  ) {
    return REGISTER_VISUAL_SRC;
  }

  return LOGIN_VISUAL_SRC;
}

function getVisualOverlayContent(visualSrc: string) {
  const isRegister = visualSrc.includes("register");

  if (isRegister) {
    return {
      eyebrow: "Novo pedido",
      title: "Pedido recebido",
      description: "Pedido #128 enviado pelo cardápio digital.",
      value: "R$ 47,90",
      icon: ShoppingBag,
    };
  }

  return {
    eyebrow: "Venda concluída",
    title: "Venda confirmada",
    description: "Pagamento aprovado e caixa atualizado.",
    value: "R$ 89,70",
    icon: CheckCircle2,
  };
}

export function AuthShell({
  title,
  description,
  sideTitle,
  sideDescription,
  footerText,
  footerLinkText,
  footerLinkHref,
  children,
  visualSrc,
  visualAlt,
}: AuthShellProps) {
  const currentVisualSrc =
    visualSrc || getDefaultVisualSrc({ footerLinkHref, title });

  const overlay = getVisualOverlayContent(currentVisualSrc);
  const OverlayIcon = overlay.icon;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#fff7ed_0,#f5f5f4_38%,#e7e5e4_100%)] px-4 py-6 text-neutral-950 dark:bg-[radial-gradient(circle_at_top,#1c1917_0,#0a0a0a_42%,#000_100%)] dark:text-neutral-50 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl items-center justify-center">
        <section className="grid w-full overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-2xl shadow-neutral-950/15 ring-1 ring-neutral-950/5 dark:border-white/10 dark:bg-neutral-950 dark:shadow-black/40 dark:ring-white/10 lg:grid-cols-[0.92fr_1.08fr]">
          <div className="flex min-h-[680px] items-center justify-center px-6 py-10 sm:px-10 lg:px-14">
            <div className="w-full max-w-[25.5rem]">
              <div className="flex justify-center">
                <MenuziLogo href="/" size="md" />
              </div>

              <div className="mt-9 text-center">
                <h1 className="text-3xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                  {title}
                </h1>

                <p className="mt-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  {description}
                </p>
              </div>

              <div className="mt-8">{children}</div>

              <p className="mt-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                {footerText}{" "}
                <Link
                  href={footerLinkHref}
                  className="font-semibold text-orange-600 transition hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300"
                >
                  {footerLinkText}
                </Link>
              </p>
            </div>
          </div>

          <aside
            className="hidden p-5 lg:block"
            aria-label={`${sideTitle} ${sideDescription}`}
          >
            <div className="relative h-full min-h-[680px] overflow-hidden rounded-[1.7rem] bg-neutral-950">
              <Image
                src={currentVisualSrc}
                alt={visualAlt || sideTitle}
                fill
                priority
                sizes="(min-width: 1024px) 560px, 100vw"
                className="object-cover"
              />

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-black/5 via-transparent to-black/35" />
              <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />

              <div className="pointer-events-none absolute right-5 top-5 w-[min(19rem,calc(100%-2.5rem))] animate-[menuzi-auth-notification_5.5s_ease-in-out_infinite]">
                <div className="relative overflow-hidden rounded-2xl border border-white/25 bg-white/15 p-3 text-white shadow-2xl shadow-black/30 backdrop-blur-2xl ring-1 ring-white/10">
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/25 via-white/5 to-black/20" />
                  <div className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-white/20 blur-2xl" />

                  <div className="relative flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/20 text-white shadow-sm backdrop-blur-xl">
                      <OverlayIcon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-semibold tracking-tight text-white">
                          {overlay.title}
                        </p>

                        <span className="shrink-0 text-[11px] font-medium text-white/60">
                          agora
                        </span>
                      </div>

                      <p className="mt-0.5 line-clamp-1 text-xs text-white/70">
                        {overlay.description}
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-2 flex items-center justify-between gap-3 border-t border-white/15 pt-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-400 shadow-sm shadow-green-400/70" />
                      Atualizado em tempo real
                    </span>

                    <span className="text-xs font-bold text-white">
                      {overlay.value}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}