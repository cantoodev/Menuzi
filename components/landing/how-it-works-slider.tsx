"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  Store,
  type LucideIcon,
} from "lucide-react";

import { Reveal, SpotlightCard } from "@/components/landing/reveal";

type Step = {
  number: string;
  title: string;
  shortTitle: string;
  eyebrow: string;
  description: string;
  icon: LucideIcon;
  bullets: string[];
  previewTitle: string;
  previewDescription: string;
  previewItems: {
    label: string;
    value: string;
  }[];
};

const steps: Step[] = [
  {
    number: "01",
    title: "Crie sua conta",
    shortTitle: "Conta",
    eyebrow: "Primeiro passo",
    description:
      "Cadastre sua loja em poucos minutos e comece com 10 dias grátis, sem cartão de crédito.",
    icon: Store,
    bullets: [
      "Cadastro simples",
      "Teste grátis liberado",
      "Acesso imediato ao painel",
    ],
    previewTitle: "Conta criada",
    previewDescription: "Sua loja pronta para iniciar a configuração.",
    previewItems: [
      { label: "Teste grátis", value: "10 dias" },
      { label: "Cartão", value: "Não precisa" },
      { label: "Status", value: "Liberado" },
    ],
  },
  {
    number: "02",
    title: "Cadastre produtos",
    shortTitle: "Produtos",
    eyebrow: "Monte o cardápio",
    description:
      "Organize categorias, produtos, preços e deixe o cardápio pronto para vender no salão ou online.",
    icon: ChefHat,
    bullets: [
      "Categorias organizadas",
      "Produtos com preço e descrição",
      "Cardápio pronto para QR Code",
    ],
    previewTitle: "Cardápio configurado",
    previewDescription: "Produtos e categorias organizados para venda.",
    previewItems: [
      { label: "Categorias", value: "8" },
      { label: "Produtos", value: "42" },
      { label: "QR Code", value: "Pronto" },
    ],
  },
  {
    number: "03",
    title: "Comece a vender",
    shortTitle: "Vendas",
    eyebrow: "Operação ativa",
    description:
      "Use PDV, mesas, comandas, delivery e caixa para registrar vendas e acompanhar a rotina do dia.",
    icon: ClipboardList,
    bullets: [
      "Venda balcão / PDV",
      "Mesas e comandas",
      "Delivery e pedidos",
    ],
    previewTitle: "Operação em andamento",
    previewDescription: "Vendas, pedidos e mesas sendo acompanhados.",
    previewItems: [
      { label: "Pedidos hoje", value: "32" },
      { label: "Mesas ocupadas", value: "8/14" },
      { label: "Caixa", value: "Aberto" },
    ],
  },
  {
    number: "04",
    title: "Acompanhe resultados",
    shortTitle: "Resultados",
    eyebrow: "Gestão clara",
    description:
      "Veja indicadores de vendas, formas de pagamento, produtos mais vendidos e desempenho do restaurante.",
    icon: BarChart3,
    bullets: [
      "Vendas por período",
      "Ticket médio",
      "Produtos mais vendidos",
    ],
    previewTitle: "Resultados do dia",
    previewDescription: "Indicadores claros para acompanhar a loja.",
    previewItems: [
      { label: "Vendas", value: "R$ 1.248" },
      { label: "Ticket médio", value: "R$ 39" },
      { label: "Top produto", value: "X-Burger" },
    ],
  },
];

const slideInterval = 4500;

export function HowItWorksSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;

    const intervalId = window.setInterval(() => {
      setActiveIndex((currentIndex) => {
        return currentIndex === steps.length - 1 ? 0 : currentIndex + 1;
      });
    }, slideInterval);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isPaused]);

  const activeStep = steps[activeIndex];
  const ActiveIcon = activeStep.icon;

  return (
    <section
      id="como-funciona"
      className="relative overflow-hidden border-y border-neutral-800 bg-neutral-950 px-4 py-24 text-white sm:px-6 lg:px-8"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
      <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-orange-300/10 blur-3xl" />

      <div className="relative mx-auto w-full max-w-7xl">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-sm font-bold uppercase tracking-widest text-orange-400">
              Como funciona
            </span>

            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Do cadastro aos resultados em poucos passos.
            </h2>

            <p className="mt-5 text-sm leading-7 text-neutral-400">
              O Menuzi guia sua loja desde a criação da conta até a operação do
              dia a dia, com um fluxo simples para começar a vender com mais
              organização.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-8 lg:grid-cols-[0.82fr_1fr] lg:items-stretch">
          <Reveal direction="left">
            <div className="space-y-4">
              {steps.map((step, index) => {
                const StepIcon = step.icon;
                const isActive = activeIndex === index;
                const isCompleted = index < activeIndex;

                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className={`group relative w-full overflow-hidden rounded-3xl border p-5 text-left transition ${
                      isActive
                        ? "border-orange-500/40 bg-orange-500/10"
                        : "border-neutral-800 bg-neutral-900/70 hover:border-neutral-700 hover:bg-neutral-900"
                    }`}
                    aria-pressed={isActive}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition ${
                          isActive
                            ? "bg-orange-500 text-white"
                            : isCompleted
                              ? "bg-green-500/10 text-green-400"
                              : "bg-neutral-950 text-orange-400"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <StepIcon className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-bold uppercase tracking-widest text-neutral-500">
                            {step.number}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              isActive
                                ? "bg-orange-500 text-white"
                                : "bg-neutral-950 text-neutral-500"
                            }`}
                          >
                            {step.shortTitle}
                          </span>
                        </div>

                        <h3 className="mt-3 text-lg font-semibold text-white">
                          {step.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-neutral-400">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    {isActive && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-800">
                        <div
                          key={activeIndex}
                          className="menuzi-step-progress h-full bg-gradient-to-r from-orange-500 to-yellow-400"
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </Reveal>

          <Reveal direction="right" delay={180}>
            <SpotlightCard className="menuzi-browser-shell-glass h-full rounded-4xl p-4">
              <div
                key={activeStep.number}
                className="menuzi-step-slide h-full overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-950"
              >
                <div className="flex items-center gap-3 border-b border-neutral-800 bg-neutral-900 px-4 py-3">
                  <div className="flex gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-red-400" />
                    <span className="h-3 w-3 rounded-full bg-yellow-400" />
                    <span className="h-3 w-3 rounded-full bg-green-400" />
                  </div>

                  <div className="flex flex-1 items-center gap-2 rounded-full border border-neutral-800 bg-neutral-950 px-4 py-2 text-xs font-medium text-neutral-500">
                    <LayoutDashboard className="h-3.5 w-3.5 text-green-400" />
                    menuzi.vercel.app/dashboard
                  </div>
                </div>

                <div className="grid gap-6 p-5 lg:grid-cols-[0.9fr_1fr]">
                  <div className="rounded-3xl bg-neutral-900 p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/10">
                        <ActiveIcon className="h-6 w-6 text-orange-400" />
                      </div>

                      <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white">
                        {activeStep.number}
                      </span>
                    </div>

                    <p className="mt-6 text-sm font-bold uppercase tracking-widest text-orange-400">
                      {activeStep.eyebrow}
                    </p>

                    <h3 className="mt-3 text-3xl font-semibold tracking-tight text-white">
                      {activeStep.previewTitle}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-neutral-400">
                      {activeStep.previewDescription}
                    </p>

                    <div className="mt-6 space-y-3">
                      {activeStep.bullets.map((bullet) => (
                        <div
                          key={bullet}
                          className="flex items-center gap-3 rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-neutral-300"
                        >
                          <CheckCircle2 className="h-4 w-4 text-orange-400" />
                          {bullet}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid content-start gap-4">
                    {activeStep.previewItems.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-3xl bg-neutral-900 p-5"
                      >
                        <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
                          {item.label}
                        </p>

                        <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
                          {item.value}
                        </p>
                      </div>
                    ))}

                    <div className="rounded-3xl bg-orange-500/10 p-5">
                      <p className="text-sm font-semibold text-orange-300">
                        Próximo passo
                      </p>

                      <p className="mt-2 text-sm leading-6 text-neutral-400">
                        O sistema avança com sua loja, desde o cadastro até a
                        gestão completa da operação.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-800 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link
                      href="/cadastro"
                      className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-bold text-white transition hover:bg-orange-600"
                    >
                      Começar grátis
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <a
                      href="#precos"
                      className="inline-flex h-12 flex-1 items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-900 px-5 text-sm font-bold text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
                    >
                      Ver condições
                    </a>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}