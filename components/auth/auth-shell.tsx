import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";

type AuthShellProps = {
  children: ReactNode;
  title: string;
  description: string;
  badge?: string;
  sideTitle: string;
  sideDescription: string;
  footerText: string;
  footerLinkText: string;
  footerLinkHref: string;
};

export function AuthShell({
  children,
  title,
  description,
  badge = "Produto premium para restaurantes",
  sideTitle,
  sideDescription,
  footerText,
  footerLinkText,
  footerLinkHref,
}: AuthShellProps) {
  const highlights = [
    "Teste grátis por 10 dias",
    "Cardápio QR Code",
    "PDV, mesas e comandas",
    "Delivery e clientes",
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-white text-neutral-950">
      <div className="absolute inset-0 overflow-hidden">
        <div className="menuzi-plasma absolute -left-24 top-24 h-80 w-80 rounded-full bg-orange-300/40 blur-3xl" />
        <div className="menuzi-plasma absolute right-0 top-10 h-96 w-96 rounded-full bg-yellow-200/50 blur-3xl" />
        <div className="menuzi-plasma absolute bottom-0 left-1/2 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-6 sm:px-6 lg:px-8">
        <MenuziLogo size="md" />

        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white/70 px-4 text-sm font-semibold text-neutral-700 shadow-sm backdrop-blur transition hover:bg-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>
      </header>

      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-96px)] w-full max-w-7xl items-center gap-10 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_480px] lg:px-8">
        <div className="hidden lg:block">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-orange-200 bg-white/70 px-4 py-2 text-sm font-semibold text-orange-700 shadow-sm backdrop-blur">
            <Sparkles className="h-4 w-4" />
            {badge}
          </div>

          <h1 className="mt-7 max-w-3xl text-5xl font-semibold tracking-tight text-neutral-950">
            {sideTitle}
          </h1>

          <p className="mt-5 max-w-xl text-base leading-8 text-neutral-600">
            {sideDescription}
          </p>

          <div className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
            {highlights.map((item) => (
              <div
                key={item}
                className="menuzi-smooth-card flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white/70 px-4 py-3 text-sm font-medium text-neutral-600 shadow-sm backdrop-blur"
              >
                <CheckCircle2 className="h-4 w-4 text-orange-500" />
                {item}
              </div>
            ))}
          </div>

          <div className="menuzi-border-card mt-10 max-w-xl rounded-4xl bg-neutral-200 p-px">
            <div className="rounded-4xl bg-white/80 p-5 shadow-xl shadow-orange-500/10 backdrop-blur">
              <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5">
                <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
                  <div>
                    <p className="text-sm font-semibold text-neutral-950">
                      Restaurante Demo
                    </p>
                    <p className="text-xs text-neutral-500">
                      Operação em tempo real
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
                    8d 14h
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    ["Vendas hoje", "R$ 1.248,90"],
                    ["Pedidos", "32"],
                    ["Mesas ocupadas", "8"],
                    ["Ticket médio", "R$ 39,02"],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-neutral-200 bg-white p-4"
                    >
                      <p className="text-sm text-neutral-500">{label}</p>
                      <p className="mt-2 text-2xl font-semibold text-neutral-950">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="menuzi-border-card rounded-4xl bg-neutral-200 p-px">
          <div className="rounded-4xl border border-neutral-200 bg-white/90 p-6 shadow-2xl shadow-orange-500/10 backdrop-blur sm:p-8">
            <div className="mb-8">
              <div className="mb-6 lg:hidden">
                <MenuziLogo size="lg" />
              </div>

              <h2 className="text-3xl font-semibold tracking-tight text-neutral-950">
                {title}
              </h2>

              <p className="mt-2 text-sm leading-6 text-neutral-600">
                {description}
              </p>
            </div>

            {children}

            <div className="mt-6 border-t border-neutral-100 pt-6 text-center text-sm text-neutral-600">
              {footerText}{" "}
              <Link
                href={footerLinkHref}
                className="font-semibold text-orange-600 transition hover:text-orange-700"
              >
                {footerLinkText}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}