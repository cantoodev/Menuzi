import Link from "next/link";
import { MenuziLogo } from "@/components/brand/menuzi-logo";
import type { ElementType, ReactNode } from "react";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  Table2,
  Truck,
  Users,
  Wallet,
  Zap,
  ChefHat,
} from "lucide-react";

import { Reveal, SpotlightCard } from "@/components/landing/reveal";

export default function HomePage() {
  const premiumHighlights = [
    {
      title: "Venda sem travar a operação",
      description:
        "Use PDV, mesas e comandas com uma experiência fluida para o atendimento do dia a dia.",
      icon: CreditCard,
    },
    {
      title: "Cardápio digital com identidade",
      description:
        "Cada loja pode usar seu próprio link, cor, descrição e WhatsApp no cardápio público.",
      icon: QrCode,
    },
    {
      title: "Controle real do negócio",
      description:
        "Acompanhe caixa, pedidos, estoque, clientes e relatórios com mais clareza.",
      icon: LayoutDashboard,
    },
  ];

  const benefits = [
    {
      title: "Operação centralizada",
      description:
        "Vendas, mesas, comandas, delivery, clientes, estoque, caixa e relatórios em um só painel.",
      icon: LayoutDashboard,
    },
    {
      title: "Atendimento mais rápido",
      description:
        "PDV, mesas, comandas e cardápio QR Code para sua equipe atender com mais agilidade.",
      icon: Zap,
    },
    {
      title: "Gestão mais clara",
      description:
        "Acompanhe vendas, formas de pagamento, estoque, caixa e desempenho do restaurante.",
      icon: BarChart3,
    },
    {
      title: "Experiência premium",
      description:
        "Uma interface moderna, responsiva e fácil de usar no computador, tablet ou celular.",
      icon: ShieldCheck,
    },
  ];

  const features = [
    {
      title: "Vendas",
      description: "Venda balcão, pedidos, múltiplos pagamentos e caixa.",
      icon: CreditCard,
      items: [
        "PDV / Venda Balcão",
        "Múltiplos pagamentos",
        "Controle de caixa",
        "Histórico de pedidos",
      ],
    },
    {
      title: "Atendimento",
      description: "Mesas, comandas, clientes e pedidos com mais organização.",
      icon: Table2,
      items: [
        "Mesas e comandas",
        "Divisão de contas",
        "Cadastro de clientes",
        "Pedidos via WhatsApp",
      ],
    },
    {
      title: "Cardápio digital",
      description: "Cardápio público com QR Code, carrinho e personalização.",
      icon: QrCode,
      items: [
        "Link público por loja",
        "QR Code do cardápio",
        "Carrinho público",
        "Cores da marca",
      ],
    },
    {
      title: "Delivery",
      description: "Configure entrega por raio, taxas e pedido mínimo.",
      icon: Truck,
      items: [
        "Faixas por distância",
        "Taxa de entrega",
        "Pedido mínimo",
        "Simulador de frete",
      ],
    },
    {
      title: "Estoque",
      description: "Controle insumos, entradas, saídas e alertas.",
      icon: Boxes,
      items: [
        "Cadastro de insumos",
        "Entrada e saída",
        "Estoque mínimo",
        "Histórico de movimentações",
      ],
    },
    {
      title: "Relatórios",
      description: "Veja resultados e acompanhe o desempenho do negócio.",
      icon: BarChart3,
      items: [
        "Vendas por período",
        "Produtos mais vendidos",
        "Formas de pagamento",
        "Indicadores do dashboard",
      ],
    },
  ];

  const steps = [
    {
      number: "01",
      title: "Crie sua conta",
      description:
        "Cadastre sua loja e comece com 10 dias grátis para testar o Menuzi.",
      icon: Store,
    },
    {
      number: "02",
      title: "Configure sua loja",
      description:
        "Adicione dados, WhatsApp, endereço, cor da marca e link público do cardápio.",
      icon: ShieldCheck,
    },
    {
      number: "03",
      title: "Cadastre produtos",
      description:
        "Organize categorias, preços, produtos ativos e informações do cardápio.",
      icon: ChefHat,
    },
    {
      number: "04",
      title: "Comece a vender",
      description:
        "Use o PDV, mesas, comandas, delivery, caixa, estoque e relatórios em tempo real.",
      icon: BarChart3,
    },
  ];

  const segments = [
    "Restaurantes",
    "Lanchonetes",
    "Pizzarias",
    "Hamburguerias",
    "Bares",
    "Food trucks",
    "Cafeterias",
    "Açaiterias",
    "Pastelarias",
    "Deliverys",
  ];

  const faqs = [
    {
      question: "O Menuzi tem teste grátis?",
      answer:
        "Sim. Cada loja pode testar o Menuzi por 10 dias antes de contratar um plano.",
    },
    {
      question: "Precisa instalar alguma coisa?",
      answer:
        "Não. O Menuzi roda pelo navegador e pode ser acessado pelo computador, tablet ou celular.",
    },
    {
      question: "O cardápio QR Code já funciona?",
      answer:
        "Sim. A loja pode compartilhar o link público, gerar QR Code e receber pedidos pelo WhatsApp.",
    },
    {
      question: "O sistema tem controle de delivery?",
      answer:
        "Sim. O Menuzi possui base de delivery por raio, com faixas de distância, taxa, pedido mínimo e simulador de frete.",
    },
    {
      question: "O sistema funciona para quais tipos de negócio?",
      answer:
        "O Menuzi funciona para restaurantes, lanchonetes, pizzarias, bares, hamburguerias, food trucks, cafeterias e operações de delivery.",
    },
  ];

  return (
    <main className="min-h-screen overflow-hidden bg-white text-neutral-950">
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-white/40 bg-white/70 shadow-sm shadow-neutral-950/5 backdrop-blur-2xl backdrop-saturate-150">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <MenuziLogo size="md" />

          <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-500 lg:flex">
            <a href="#beneficios" className="transition hover:text-orange-600">
              Benefícios
            </a>
            <a
              href="#funcionalidades"
              className="transition hover:text-orange-600"
            >
              Funcionalidades
            </a>
            <a
              href="#como-funciona"
              className="transition hover:text-orange-600"
            >
              Como funciona
            </a>
            <a href="#precos" className="transition hover:text-orange-600">
              Preços
            </a>
            <a href="#faq" className="transition hover:text-orange-600">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 sm:inline-flex"
            >
              Entrar
            </Link>

            <Link
              href="/cadastro"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800"
            >
              Começar grátis
            </Link>
          </div>
        </div>
      </header>

      <section className="relative bg-white pt-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="menuzi-plasma absolute -left-24 top-24 h-80 w-80 rounded-full bg-orange-300/40 blur-3xl" />
          <div className="menuzi-plasma absolute right-0 top-10 h-96 w-96 rounded-full bg-yellow-200/50 blur-3xl" />
          <div className="menuzi-plasma absolute bottom-0 left-1/2 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
        </div>

        <div className="relative mx-auto grid w-full max-w-7xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_0.95fr] lg:px-8 lg:py-28">
          <div className="flex flex-col justify-center">
            <Reveal direction="left">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-orange-200 bg-white/70 px-4 py-2 text-sm font-semibold text-orange-700 shadow-sm backdrop-blur">
                <Sparkles className="h-4 w-4" />
                Produto premium para restaurantes
              </div>
            </Reveal>

            <Reveal direction="left" delay={120}>
              <h1 className="mt-7 max-w-4xl text-5xl font-semibold tracking-tight text-neutral-950 sm:text-6xl lg:text-7xl">
                Controle seu restaurante com uma{" "}
                <span className="menuzi-gradient-text font-bold">
                  gestão mais inteligente.
                </span>
              </h1>
            </Reveal>

            <Reveal direction="left" delay={220}>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-neutral-600">
                O Menuzi reúne atendimento, vendas, cardápio digital, delivery,
                estoque, caixa e relatórios em uma plataforma premium para
                restaurantes modernos.
              </p>
            </Reveal>

            <Reveal direction="left" delay={320}>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/cadastro"
                  className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-7 text-sm font-semibold text-white shadow-xl shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-orange-600"
                >
                  Começar teste grátis
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href="#funcionalidades"
                  className="inline-flex h-13 items-center justify-center rounded-2xl border border-neutral-300 bg-white px-7 text-sm font-semibold text-neutral-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-neutral-50"
                >
                  Ver funcionalidades
                </a>
              </div>
            </Reveal>

            <Reveal direction="left" delay={420}>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {["10 dias grátis", "Sem instalação", "Painel responsivo"].map(
                  (item) => (
                    <div
                      key={item}
                      className="menuzi-smooth-card flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white/70 px-4 py-3 text-sm font-medium text-neutral-600 shadow-sm backdrop-blur"
                    >
                      <CheckCircle2 className="h-4 w-4 text-orange-500" />
                      {item}
                    </div>
                  )
                )}
              </div>
            </Reveal>
          </div>

          <Reveal direction="right" delay={260}>
            <DashboardMockup />
          </Reveal>
        </div>
      </section>

      <section className="border-y border-neutral-200 bg-neutral-50 py-5">
        <div className="relative overflow-hidden">
          <div className="menuzi-marquee flex w-max gap-3">
            {[...segments, ...segments].map((segment, index) => (
              <div
                key={`${segment}-${index}`}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2 text-sm font-semibold text-neutral-700 shadow-sm"
              >
                <ChefHat className="h-4 w-4 text-orange-500" />
                {segment}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-white px-4 py-24 sm:px-6 lg:px-8">
        <div className="absolute left-0 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-orange-100 blur-3xl" />
        <div className="absolute right-0 top-10 h-72 w-72 rounded-full bg-yellow-100 blur-3xl" />

        <div className="relative mx-auto w-full max-w-7xl">
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <span className="text-sm font-bold uppercase tracking-widest text-orange-500">
                Experiência premium
              </span>

              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Um sistema bonito, rápido e pronto para operação real.
              </h2>

              <p className="mt-5 text-sm leading-7 text-neutral-600">
                O Menuzi foi pensado para parecer simples para a equipe, mas
                poderoso para quem precisa gerenciar o restaurante com controle.
              </p>
            </div>
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {premiumHighlights.map((item, index) => {
              const Icon = item.icon;

              return (
                <Reveal key={item.title} delay={index * 140}>
                  <SpotlightCard className="menuzi-smooth-card rounded-4xl border border-neutral-200 bg-white p-6 shadow-sm">
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-orange-50">
                      <Icon className="h-6 w-6 text-orange-500" />
                    </div>

                    <h3 className="mt-8 text-xl font-semibold text-neutral-950">
                      {item.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-neutral-600">
                      {item.description}
                    </p>

                    <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <div className="menuzi-soft-pulse h-full w-2/3 rounded-full bg-gradient-to-r from-orange-500 to-yellow-400" />
                    </div>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="beneficios"
        className="bg-neutral-50 px-4 py-24 sm:px-6 lg:px-8"
      >
        <div className="mx-auto w-full max-w-7xl">
          <Reveal>
            <SectionHeader
              eyebrow="Benefícios"
              title="Um painel pensado para deixar a operação mais leve."
              description="Controle o restaurante com mais clareza, menos planilhas e menos improviso no dia a dia."
              theme="light"
            />
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {benefits.map((benefit, index) => {
              const Icon = benefit.icon;

              return (
                <Reveal key={benefit.title} delay={index * 120}>
                  <InteractiveCard theme="light">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50">
                      <Icon className="h-6 w-6 text-orange-500" />
                    </div>

                    <h3 className="mt-8 text-xl font-semibold text-neutral-950">
                      {benefit.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-neutral-600">
                      {benefit.description}
                    </p>
                  </InteractiveCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="como-funciona"
        className="relative overflow-hidden border-y border-neutral-800 bg-neutral-950 px-4 py-24 text-white sm:px-6 lg:px-8"
      >
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-orange-300/10 blur-3xl" />

        <div className="relative mx-auto w-full max-w-7xl">
          <Reveal>
            <SectionHeader
              eyebrow="Como funciona"
              title="Da criação da conta à primeira venda em poucos passos."
              description="Um fluxo simples para configurar a loja, cadastrar produtos e começar a vender."
              theme="dark"
            />
          </Reveal>

          <div className="relative mt-14">
            <div className="grid gap-5 lg:grid-cols-4">
              {steps.map((step, index) => {
                const Icon = step.icon;

                return (
                  <Reveal key={step.title} delay={index * 140}>
                    <div className="menuzi-border-card menuzi-smooth-card rounded-3xl bg-neutral-900 p-px">
                      <div className="h-full rounded-3xl border border-neutral-800 bg-neutral-950 p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-sm font-semibold text-white">
                            {step.number}
                          </div>

                          <div className="menuzi-float flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-900">
                            <Icon className="h-5 w-5 text-orange-400" />
                          </div>
                        </div>

                        <h3 className="mt-8 text-xl font-semibold text-white">
                          {step.title}
                        </h3>

                        <p className="mt-3 text-sm leading-6 text-neutral-400">
                          {step.description}
                        </p>

                        <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-neutral-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-yellow-400"
                            style={{ width: `${(index + 1) * 25}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        id="funcionalidades"
        className="bg-gradient-to-b from-neutral-50 to-white px-4 py-24 sm:px-6 lg:px-8"
      >
        <div className="mx-auto w-full max-w-7xl">
          <Reveal>
            <SectionHeader
              eyebrow="Funcionalidades"
              title="Tudo que seu restaurante precisa em um só lugar."
              description="Módulos organizados para vendas, atendimento, gestão, delivery e acompanhamento do negócio."
              theme="light"
            />
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon;

              return (
                <Reveal key={feature.title} delay={index * 100}>
                  <InteractiveCard theme="light">
                    <div className="flex items-center justify-between">
                      <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-orange-50">
                        <Icon className="h-6 w-6 text-orange-500" />
                      </div>

                      <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-500">
                        {feature.items.length} recursos
                      </span>
                    </div>

                    <h3 className="mt-7 text-2xl font-semibold text-neutral-950">
                      {feature.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-neutral-600">
                      {feature.description}
                    </p>

                    <div className="mt-6 space-y-3">
                      {feature.items.map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-medium text-neutral-700"
                        >
                          <CheckCircle2 className="h-4 w-4 text-orange-500" />
                          {item}
                        </div>
                      ))}
                    </div>
                  </InteractiveCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-neutral-950 px-4 py-24 text-white sm:px-6 lg:px-8">
        <div className="absolute inset-0">
          <div className="menuzi-plasma absolute left-10 top-10 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
          <div className="menuzi-plasma absolute bottom-0 right-10 h-96 w-96 rounded-full bg-yellow-400/10 blur-3xl" />
        </div>

        <div className="relative mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-[0.9fr_1fr] lg:items-center">
          <Reveal direction="left">
            <div>
              <span className="text-sm font-bold uppercase tracking-widest text-orange-400">
                Produto premium
              </span>

              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Mais organização para vender, atender e acompanhar resultados.
              </h2>

              <p className="mt-5 text-sm leading-7 text-neutral-400">
                O Menuzi foi criado para reunir as principais rotinas do
                restaurante em uma experiência simples, moderna e preparada para
                o crescimento da loja.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <MetricCard label="Atendimento" value="Mesas e comandas" />
                <MetricCard label="Vendas" value="PDV completo" />
                <MetricCard label="Delivery" value="Frete por raio" />
                <MetricCard label="Gestão" value="Caixa e relatórios" />
              </div>
            </div>
          </Reveal>

          <Reveal direction="right" delay={180}>
            <div className="rounded-4xl border border-neutral-800 bg-neutral-900 p-4">
              <div className="rounded-3xl border border-neutral-800 bg-neutral-950 p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-neutral-500">
                      Operação em tempo real
                    </p>
                    <h3 className="text-2xl font-semibold text-white">
                      Controle do restaurante
                    </h3>
                  </div>

                  <div className="rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white">
                    Premium
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    ["Mesa 04", "Comanda aberta", "R$ 86,50"],
                    ["Balcão", "Venda em andamento", "R$ 42,00"],
                    ["Delivery", "Pedido via WhatsApp", "R$ 71,90"],
                  ].map(([name, status, value], index) => (
                    <Reveal key={name} delay={index * 120}>
                      <SpotlightCard className="menuzi-smooth-card rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-white">{name}</p>
                            <p className="mt-1 text-xs text-neutral-500">
                              {status}
                            </p>
                          </div>

                          <span className="rounded-full bg-neutral-950 px-3 py-1 text-xs font-semibold text-orange-400">
                            {value}
                          </span>
                        </div>
                      </SpotlightCard>
                    </Reveal>
                  ))}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <DarkFeatureCard icon={MapPin} title="Delivery por raio" />
                  <DarkFeatureCard icon={Users} title="Clientes cadastrados" />
                  <DarkFeatureCard icon={Boxes} title="Estoque controlado" />
                  <DarkFeatureCard icon={Wallet} title="Caixa organizado" />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="precos" className="bg-white px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-[0.9fr_1fr] lg:items-center">
          <Reveal direction="left">
            <div>
              <span className="text-sm font-bold uppercase tracking-widest text-orange-500">
                Preços
              </span>

              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Comece grátis. Assine quando fizer sentido.
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-neutral-600">
                Teste o Menuzi por 10 dias e veja como o sistema pode ajudar sua
                loja a vender melhor, atender com mais agilidade e controlar a
                operação.
              </p>
            </div>
          </Reveal>

          <Reveal direction="right" delay={160}>
            <div className="menuzi-border-card rounded-4xl bg-neutral-200 p-px">
              <div className="rounded-4xl bg-neutral-50 p-5">
                <div className="rounded-3xl border border-orange-200 bg-white p-7 shadow-xl shadow-orange-500/10">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-bold uppercase tracking-widest text-orange-500">
                        Plano Menuzi
                      </p>

                      <h3 className="mt-3 text-4xl font-semibold text-neutral-950">
                        Teste grátis
                      </h3>

                      <p className="mt-3 text-sm text-neutral-600">
                        10 dias para experimentar o sistema.
                      </p>
                    </div>

                    <span className="rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white">
                      Sem cartão
                    </span>
                  </div>

                  <div className="mt-8 grid gap-3">
                    {[
                      "PDV, mesas e comandas",
                      "Cardápio QR Code com WhatsApp",
                      "Clientes e delivery por raio",
                      "Estoque, caixa e relatórios",
                      "Painel moderno e responsivo",
                    ].map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-3 rounded-2xl bg-neutral-50 px-4 py-3 text-sm font-semibold text-neutral-700"
                      >
                        <CheckCircle2 className="h-4 w-4 text-orange-500" />
                        {item}
                      </div>
                    ))}
                  </div>

                  <Link
                    href="/cadastro"
                    className="mt-8 inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 text-sm font-semibold text-white transition hover:bg-orange-600"
                  >
                    Começar agora
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="faq" className="bg-neutral-50 px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl">
          <Reveal>
            <SectionHeader
              eyebrow="FAQ"
              title="Perguntas frequentes"
              description="Respostas rápidas para entender como o Menuzi funciona."
              theme="light"
              center
            />
          </Reveal>

          <div className="mt-12 space-y-4">
            {faqs.map((faq, index) => (
              <Reveal key={faq.question} delay={index * 100}>
                <details className="group rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-50">
                        <HelpCircle className="h-5 w-5 text-orange-500" />
                      </div>

                      <h3 className="font-semibold text-neutral-950">
                        {faq.question}
                      </h3>
                    </div>

                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xl font-semibold text-orange-500 transition group-open:rotate-45">
                      +
                    </span>
                  </summary>

                  <div className="mt-5 border-t border-neutral-100 pt-5">
                    <p className="text-sm leading-7 text-neutral-600">
                      {faq.answer}
                    </p>
                  </div>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-neutral-950 px-4 py-20 text-white sm:px-6 lg:px-8">
        <div className="absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-orange-500/20 blur-3xl" />

        <Reveal>
          <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-8 rounded-4xl border border-neutral-800 bg-neutral-900 p-8 text-center md:flex-row md:text-left">
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-orange-400">
                Comece agora
              </p>

              <h2 className="mt-3 text-4xl font-semibold tracking-tight text-white">
                Pronto para organizar seu restaurante?
              </h2>

              <p className="mt-3 text-sm leading-7 text-neutral-400">
                Crie sua conta e teste o Menuzi grátis por 10 dias.
              </p>
            </div>

            <Link
              href="/cadastro"
              className="inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-7 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-orange-600"
            >
              Criar conta grátis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>
      </section>
    </main>
  );
}

function DashboardMockup() {
  return (
    <div className="menuzi-float flex items-center justify-center lg:justify-end">
      <div className="relative w-full max-w-xl">
        <div className="menuzi-orbit absolute -right-4 top-10 z-10 hidden h-14 w-14 items-center justify-center rounded-2xl border border-orange-200 bg-white shadow-xl shadow-orange-500/10 lg:flex">
          <QrCode className="h-6 w-6 text-orange-500" />
        </div>

        <div className="menuzi-orbit absolute -left-4 bottom-20 z-10 hidden h-14 w-14 items-center justify-center rounded-2xl border border-green-200 bg-white shadow-xl shadow-green-500/10 lg:flex">
          <Truck className="h-6 w-6 text-green-600" />
        </div>

        <div className="absolute -inset-6 rounded-4xl bg-orange-500/20 blur-3xl" />

        <SpotlightCard className="relative rounded-4xl border border-neutral-200 bg-white p-4 shadow-2xl shadow-orange-500/15">
          <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500">
                  <Store className="h-5 w-5 text-white" />
                </div>

                <div>
                  <p className="font-semibold text-neutral-950">
                    Restaurante Demo
                  </p>
                  <p className="text-xs text-neutral-500">
                    Painel administrativo
                  </p>
                </div>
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
                  className="menuzi-smooth-card rounded-2xl border border-neutral-200 bg-white p-4"
                >
                  <p className="text-sm text-neutral-500">{label}</p>
                  <p className="mt-2 text-2xl font-semibold text-neutral-950">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="mb-4 flex items-center justify-between">
                <p className="font-semibold text-neutral-950">
                  Últimos pedidos
                </p>
                <p className="text-xs font-semibold text-orange-500">Ao vivo</p>
              </div>

              <div className="space-y-3">
                {[
                  ["Mesa 04", "R$ 86,50", "Pago"],
                  ["Balcão", "R$ 42,00", "Aberto"],
                  ["Delivery", "R$ 71,90", "WhatsApp"],
                ].map(([origin, value, status]) => (
                  <div
                    key={origin}
                    className="menuzi-smooth-card flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-950">
                        {origin}
                      </p>
                      <p className="text-xs text-neutral-500">{status}</p>
                    </div>

                    <p className="text-sm font-semibold text-orange-500">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <SmallMockupCard
                icon={Wallet}
                title="Caixa aberto"
                description="Controle em tempo real"
                color="orange"
              />

              <SmallMockupCard
                icon={ClipboardList}
                title="Pedidos ativos"
                description="Mesas, balcão e delivery"
                color="green"
              />
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}

function SmallMockupCard({
  icon: Icon,
  title,
  description,
  color,
}: {
  icon: ElementType;
  title: string;
  description: string;
  color: "orange" | "green";
}) {
  const classes =
    color === "orange"
      ? "bg-orange-50 text-orange-500"
      : "bg-green-50 text-green-600";

  return (
    <SpotlightCard className="menuzi-smooth-card rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${classes}`}
        >
          <Icon className="h-5 w-5" />
        </div>

        <div>
          <p className="text-sm font-semibold text-neutral-950">{title}</p>
          <p className="text-xs text-neutral-500">{description}</p>
        </div>
      </div>
    </SpotlightCard>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
  theme,
  center = false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  theme: "light" | "dark";
  center?: boolean;
}) {
  const isDark = theme === "dark";

  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <span
        className={`text-sm font-bold uppercase tracking-widest ${
          isDark ? "text-orange-400" : "text-orange-500"
        }`}
      >
        {eyebrow}
      </span>

      <h2
        className={`mt-4 text-4xl font-semibold tracking-tight sm:text-5xl ${
          isDark ? "text-white" : "text-neutral-950"
        }`}
      >
        {title}
      </h2>

      <p
        className={`mt-5 text-sm leading-7 ${
          isDark ? "text-neutral-400" : "text-neutral-600"
        }`}
      >
        {description}
      </p>
    </div>
  );
}

function InteractiveCard({
  children,
  theme,
}: {
  children: ReactNode;
  theme: "light" | "dark";
}) {
  const isDark = theme === "dark";

  return (
    <SpotlightCard
      className={`menuzi-border-card menuzi-smooth-card rounded-3xl p-px duration-300 ${
        isDark ? "bg-neutral-800" : "bg-neutral-200"
      }`}
    >
      <div
        className={`h-full rounded-3xl p-6 ${
          isDark ? "bg-neutral-950" : "bg-white"
        }`}
      >
        {children}
      </div>
    </SpotlightCard>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <SpotlightCard className="menuzi-smooth-card rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
        {label}
      </p>

      <p className="mt-2 text-xl font-semibold text-white">{value}</p>
    </SpotlightCard>
  );
}

function DarkFeatureCard({
  icon: Icon,
  title,
}: {
  icon: ElementType;
  title: string;
}) {
  return (
    <SpotlightCard className="menuzi-smooth-card rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
      <div className="flex items-center gap-3">
        <div className="menuzi-soft-pulse flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10">
          <Icon className="h-5 w-5 text-orange-400" />
        </div>

        <p className="text-sm font-semibold text-white">{title}</p>
      </div>
    </SpotlightCard>
  );
}