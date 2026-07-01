"use client";

import Image from "next/image";
import Link from "next/link";
import { MenuziLogo } from "@/components/brand/menuzi-logo";
import { HowItWorksSlider } from "@/components/landing/how-it-works-slider";
import { useEffect, useState, type ElementType, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Globe2,
  HelpCircle,
  LayoutDashboard,
  LockKeyhole,
  MessageCircle,
  MonitorSmartphone,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Table2,
  Truck,
  Wallet,
  Zap,
} from "lucide-react";

import { Reveal, SpotlightCard } from "@/components/landing/reveal";

const supportWhatsappUrl =
  "https://wa.me/5531971554059?text=Ol%C3%A1%2C%20tenho%20interesse%20em%20conhecer%20o%20Menuzi.";

const companyInfo = {
  name: "Menuzi",
  description: "Gestão simples para restaurantes, lanchonetes e operações de delivery.",
  email: "contato@menuzi.com.br",
  phone: "(31) 97155-4059",
  address: "Belo Horizonte - MG",
  instagram: "https://instagram.com/menuziapp",
  facebook: "https://facebook.com/menuziapp",
  website: "https://menuzi.app",
};

const services = [
  {
    title: "PDV e vendas",
    description:
      "Venda no balcão sem complicação, registre pagamentos e veja o movimento do dia com clareza.",
    icon: CreditCard,
  },
  {
    title: "Mesas e comandas",
    description:
      "Abra comandas, lance pedidos na mesa e feche a conta sem depender de papel ou improviso.",
    icon: Table2,
  },
  {
    title: "Cardápio digital",
    description:
      "Mostre seus produtos em um cardápio bonito, fácil de acessar por link ou QR Code.",
    icon: QrCode,
  },
  {
    title: "Delivery",
    description:
      "Receba pedidos de retirada e entrega com endereço, taxa, pedido mínimo e dados do cliente no lugar certo.",
    icon: Truck,
  },
  {
    title: "Estoque",
    description:
      "Controle insumos, custos e ficha técnica para entender melhor o que entra e sai da cozinha.",
    icon: Boxes,
  },
  {
    title: "Relatórios",
    description:
      "Acompanhe o que vende mais, como os clientes pagam e onde sua operação pode melhorar.",
    icon: BarChart3,
  },
];

const systemHighlights = [
  "Dashboard com indicadores do dia",
  "Abertura e fechamento de caixa",
  "Mesas, comandas e pedidos",
  "Cardápio digital com QR Code",
  "Controle de estoque e ficha técnica",
  "Relatórios de vendas e pagamentos",
];

const authorityItems = [
  {
    title: "Operação mais organizada",
    description:
      "Pedidos, pagamentos, mesas e estoque em um só lugar, sem depender de várias planilhas abertas.",
    icon: BadgeCheck,
  },
  {
    title: "Atendimento mais rápido",
    description:
      "Sua equipe ganha tempo no balcão, no salão e na cozinha, principalmente nos horários de pico.",
    icon: Zap,
  },
  {
    title: "Painel responsivo",
    description:
      "Use pelo navegador no computador, tablet ou celular. Entrou, acessou, começou a operar.",
    icon: MonitorSmartphone,
  },
];

const pricingFeatures = [
  "PDV, mesas e comandas",
  "Cardápio digital com QR Code",
  "Pedidos, clientes e delivery",
  "Controle de caixa diário",
  "Estoque e ficha técnica",
  "Relatórios de vendas",
  "Recibos e impressão",
  "Programa de fidelidade",
  "10 dias grátis",
  "Sem cartão de crédito",
  "Cancele quando quiser",
  "Suporte para configuração",
];

const faqs = [
  {
    question: "O Menuzi tem teste grátis?",
    answer:
      "Sim. Você testa por 10 dias, mexe no painel, cadastra produtos e valida se faz sentido para sua loja antes de contratar.",
  },
  {
    question: "Preciso instalar algum programa?",
    answer:
      "Não precisa instalar nada. O Menuzi roda no navegador e pode ser usado no computador, tablet ou celular.",
  },
  {
    question: "Posso cancelar quando quiser?",
    answer:
      "Sim. Sem contrato longo e sem burocracia. Se não fizer sentido para sua operação, você pode cancelar.",
  },
  {
    question: "O sistema funciona para delivery?",
    answer:
      "Sim. Dá para trabalhar com retirada e delivery, mantendo dados do cliente, endereço, taxa e status do pedido organizados.",
  },
  {
    question: "O cardápio digital já vem incluso?",
    answer:
      "Sim. Você monta o cardápio, compartilha o link ou QR Code e o cliente consegue fazer o pedido pelo próprio celular.",
  },
  {
    question: "Consigo falar com suporte?",
    answer:
      "Sim. Você pode chamar no WhatsApp, tirar dúvidas e entender o melhor jeito de começar a configurar sua loja.",
  },
];

const segments = [
  "Restaurantes",
  "Lanchonetes",
  "Hamburguerias",
  "Pizzarias",
  "Bares",
  "Food trucks",
  "Cafeterias",
  "Açaiterias",
  "Pastelarias",
  "Deliverys",
];

export default function HomePage() {
  const [headerScrolled, setHeaderScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setHeaderScrolled(window.scrollY > 8);
    }

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <main className="min-h-screen overflow-hidden bg-white text-neutral-950">
      <header
        className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${
          headerScrolled
            ? "border-b border-white/10 bg-neutral-950/90 shadow-lg shadow-black/20 backdrop-blur-2xl"
            : "border-b border-white/10 bg-neutral-950/75 backdrop-blur-xl"
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
          <Link href="/" className="relative block h-9 w-[132px] shrink-0">
            <Image
              src="/brand/menuzi-logo-white.svg"
              alt="Menuzi"
              fill
              priority
              sizes="132px"
              className="object-contain"
            />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-300 lg:flex">
            <a href="#servicos" className="transition hover:text-orange-400">
              Serviços
            </a>
            <a href="#sistema" className="transition hover:text-orange-400">
              Sistema
            </a>
            <a
              href="#como-funciona"
              className="transition hover:text-orange-400"
            >
              Como funciona
            </a>
            <a href="#precos" className="transition hover:text-orange-400">
              Preços
            </a>
            <a href="#faq" className="transition hover:text-orange-400">
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={supportWhatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15 md:inline-flex"
            >
              <MessageCircle className="h-4 w-4" />
              Suporte
            </a>

            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/10 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/15 sm:h-10 sm:px-4 sm:text-sm"
            >
              Entrar
            </Link>

            <Link
              href="/cadastro"
              className="inline-flex h-9 items-center justify-center rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white shadow-xl shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-orange-600 sm:h-10 sm:px-4 sm:text-sm"
            >
              Testar grátis
            </Link>
          </div>
        </div>
      </header>

      <section className="relative bg-white pt-16 sm:pt-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-0 h-[360px] w-[360px] -translate-x-1/2 rounded-full bg-orange-100 blur-3xl sm:h-[560px] sm:w-[560px]" />
          <div className="absolute right-0 top-28 h-72 w-72 rounded-full bg-yellow-100 blur-3xl sm:h-96 sm:w-96" />
          <div className="absolute left-0 top-48 h-64 w-64 rounded-full bg-orange-50 blur-3xl sm:h-80 sm:w-80" />
        </div>

        <div className="relative mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.02fr] lg:px-8 lg:py-28">
          <div className="flex flex-col justify-center">
            <Reveal direction="left" delay={120}>
              <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-neutral-950 sm:text-6xl lg:text-7xl">
                Menos correria na operação.{" "}
                <span className="menuzi-gradient-text font-bold">
                  Mais controle no seu restaurante.
                </span>
              </h1>
            </Reveal>

            <Reveal direction="left" delay={220}>
              <p className="mt-5 max-w-2xl text-base leading-7 text-neutral-600 sm:mt-6 sm:text-lg sm:leading-8">
                O Menuzi ajuda sua loja a vender, atender, controlar caixa,
                acompanhar pedidos e entender os números do dia sem transformar
                tudo em planilha, papel e conversa perdida no WhatsApp.
              </p>
            </Reveal>

            <Reveal direction="left" delay={320}>
              <div className="mt-7 grid gap-3 sm:mt-9 sm:flex sm:flex-row">
                <Link
                  href="/cadastro"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 text-sm font-semibold text-white shadow-xl shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 sm:px-7"
                >
                  Começar 10 dias grátis
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href={supportWhatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-6 text-sm font-semibold text-neutral-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-neutral-50 sm:px-7"
                >
                  <MessageCircle className="h-4 w-4" />
                  Falar com suporte
                </a>
              </div>
            </Reveal>

            <Reveal direction="left" delay={420}>
              <div className="mt-6 grid gap-2 sm:mt-8 sm:grid-cols-3 sm:gap-3">
                {[
                  "Sem cartão de crédito",
                  "Sem instalação",
                  "Acesso pelo navegador",
                ].map((item) => (
                  <div
                    key={item}
                    className="menuzi-smooth-card flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-xs font-medium text-neutral-600 shadow-sm sm:px-4 sm:text-sm"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-orange-500" />
                    {item}
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal direction="right" delay={260}>
            <BrowserDashboardMockup />
          </Reveal>
        </div>
      </section>

      <section className="bg-neutral-50 py-4 sm:py-5">
        <div className="relative overflow-hidden">
          <div className="menuzi-marquee flex w-max gap-2 sm:gap-3">
            {[...segments, ...segments].map((segment, index) => (
              <div
                key={`${segment}-${index}`}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 shadow-sm sm:px-5 sm:text-sm"
              >
                <ChefHat className="h-4 w-4 text-orange-500" />
                {segment}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="servicos"
        className="bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
      >
        <div className="mx-auto w-full max-w-7xl">
          <Reveal>
            <SectionHeader
              eyebrow="Serviços e funcionalidades"
              title="As rotinas da loja no mesmo lugar."
              description="Do pedido ao caixa, o Menuzi organiza o que costuma ficar espalhado entre papel, planilha e mensagens."
              theme="light"
              center
            />
          </Reveal>

          <div className="mt-9 grid gap-4 sm:mt-12 md:grid-cols-2 xl:grid-cols-3">
            {services.map((service, index) => {
              const Icon = service.icon;

              return (
                <Reveal key={service.title} delay={index * 100}>
                  <InteractiveCard theme="light">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 sm:h-13 sm:w-13">
                      <Icon className="h-6 w-6 text-orange-500" />
                    </div>

                    <h3 className="mt-6 text-xl font-semibold text-neutral-950 sm:mt-7 sm:text-2xl">
                      {service.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-neutral-600">
                      {service.description}
                    </p>
                  </InteractiveCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="sistema"
        className="relative overflow-hidden bg-neutral-950 px-4 py-16 text-white sm:px-6 sm:py-24 lg:px-8"
      >
        <div className="absolute -left-24 top-10 h-64 w-64 rounded-full bg-orange-500/20 blur-3xl sm:h-80 sm:w-80" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-orange-300/10 blur-3xl sm:h-96 sm:w-96" />

        <div className="relative mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-[0.9fr_1fr] lg:items-center">
          <Reveal direction="left">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-orange-400 sm:text-sm">
                Veja o sistema em ação
              </span>

              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                Um painel feito para acompanhar o dia da loja de verdade.
              </h2>

              <p className="mt-5 text-sm leading-7 text-neutral-400">
                Veja pedidos entrando, caixa aberto, vendas do dia, mesas em
                atendimento e atalhos importantes sem precisar procurar informação
                em várias telas.
              </p>

              <div className="mt-7 grid gap-2 sm:mt-8 sm:gap-3">
                {systemHighlights.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm font-semibold text-neutral-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-orange-400" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal direction="right" delay={180}>
            <BrowserFeatureMockup />
          </Reveal>
        </div>
      </section>

      <section className="bg-neutral-50 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Reveal>
            <SectionHeader
              eyebrow="Autoridade"
              title="Para quem precisa de controle sem complicar o atendimento."
              description="O Menuzi foi pensado para a rotina corrida de loja: vender rápido, acompanhar pedidos e fechar o dia com mais segurança."
              theme="light"
              center
            />
          </Reveal>

          <div className="mt-9 grid gap-4 sm:mt-12 md:grid-cols-3">
            {authorityItems.map((item, index) => {
              const Icon = item.icon;

              return (
                <Reveal key={item.title} delay={index * 140}>
                  <SpotlightCard className="menuzi-smooth-card rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:rounded-4xl sm:p-6">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 sm:h-13 sm:w-13">
                      <Icon className="h-6 w-6 text-orange-500" />
                    </div>

                    <h3 className="mt-6 text-lg font-semibold text-neutral-950 sm:mt-8 sm:text-xl">
                      {item.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-neutral-600">
                      {item.description}
                    </p>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <HowItWorksSlider />

      <section
        id="precos"
        className="relative overflow-hidden bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
      >
        <div className="absolute left-0 top-10 h-64 w-64 rounded-full bg-orange-100 blur-3xl sm:h-80 sm:w-80" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-yellow-100 blur-3xl sm:h-96 sm:w-96" />

        <div className="relative mx-auto w-full max-w-7xl">
          <Reveal>
            <div className="mx-auto max-w-4xl text-center">
              <span className="text-xs font-bold uppercase tracking-widest text-orange-500 sm:text-sm">
                Preços
              </span>

              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Teste na sua rotina antes de decidir.
              </h2>

              <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-neutral-600">
                Use o Menuzi por 10 dias, cadastre sua loja, teste pedidos,
                simule o atendimento e veja na prática se ele combina com sua
                operação.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-8 sm:mt-14 lg:grid-cols-[1fr_0.85fr] lg:items-start">
            <Reveal direction="left">
              <SpotlightCard className="menuzi-glass menuzi-glass-highlight menuzi-glow-orange menuzi-smooth-card rounded-4xl p-3 sm:p-5">
                <div className="rounded-3xl border border-white/70 bg-white/70 p-5 backdrop-blur-xl sm:p-8">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-orange-600 sm:px-4 sm:text-xs">
                        <Sparkles className="h-4 w-4" />
                        Teste gratuito
                      </div>

                      <h3 className="mt-5 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                        10 dias grátis
                      </h3>

                      <p className="mt-3 max-w-xl text-sm leading-7 text-neutral-600">
                        Comece com calma, explore o painel e configure sua loja
                        antes de decidir se quer continuar.
                      </p>
                    </div>

                    <div className="rounded-3xl border border-orange-200 bg-white p-5 text-center shadow-sm">
                      <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                        Primeiro acesso
                      </p>

                      <div className="mt-3 flex items-end justify-center gap-2">
                        <span className="text-5xl font-bold tracking-tight text-orange-500 sm:text-6xl">
                          R$0
                        </span>
                        <span className="mb-2 text-sm font-semibold text-neutral-500">
                          / teste
                        </span>
                      </div>

                      <p className="mt-2 text-xs font-medium text-neutral-500">
                        Sem cartão • Sem fidelidade
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-3">
                    <PricingMiniCard
                      icon={CheckCircle2}
                      title="Sem cartão"
                      description="Teste sem informar dados de pagamento."
                    />

                    <PricingMiniCard
                      icon={LockKeyhole}
                      title="Sem fidelidade"
                      description="Você decide se continua depois do teste."
                    />

                    <PricingMiniCard
                      icon={MessageCircle}
                      title="Com suporte"
                      description="Tire dúvidas antes de começar."
                    />
                  </div>

                  <div className="my-7 border-t border-neutral-200 sm:my-8" />

                  <p className="text-xs font-bold uppercase tracking-widest text-neutral-400 sm:text-sm">
                    Incluído no teste
                  </p>

                  <div className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4">
                    {pricingFeatures.map((feature) => (
                      <div key={feature} className="flex items-center gap-3">
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-50">
                          <CheckCircle2 className="h-4 w-4 text-orange-500" />
                        </div>

                        <span className="text-sm font-semibold text-neutral-700">
                          {feature}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-7 grid gap-3 sm:mt-8 sm:grid-cols-2">
                    <Link
                      href="/cadastro"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 text-sm font-bold text-white shadow-xl shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-orange-600"
                    >
                      Começar 10 dias grátis
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <a
                      href={supportWhatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-6 text-sm font-bold text-neutral-800 transition hover:bg-neutral-50"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Falar com suporte
                    </a>
                  </div>
                </div>
              </SpotlightCard>
            </Reveal>

            <Reveal direction="right" delay={180}>
              <div className="space-y-5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-orange-500 sm:text-sm">
                    Por que testar?
                  </span>

                  <h3 className="mt-3 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
                    Valide o Menuzi no dia a dia da sua loja.
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-neutral-600">
                    A ideia é simples: você testa com sua operação real, entende
                    o fluxo e só continua se fizer sentido.
                  </p>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <PriceReason
                    number="01"
                    title="Comece sem compromisso"
                    description="Entre, mexa no sistema e avalie com calma, sem contrato longo ou compromisso escondido."
                  />

                  <PriceReason
                    number="02"
                    title="Configure sua operação"
                    description="Coloque os dados da sua loja, cadastre produtos e veja como o Menuzi se comporta na sua rotina."
                  />

                  <PriceReason
                    number="03"
                    title="Teste as principais rotinas"
                    description="Passe pelos principais pontos da operação: venda, pedido, caixa, delivery, estoque e relatórios."
                  />

                  <PriceReason
                    number="04"
                    title="Decida com segurança"
                    description="Gostou do fluxo? Continue. Não encaixou? Você não fica preso a nada."
                  />
                </div>

                <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-orange-500" />

                    <div>
                      <p className="font-semibold text-orange-900">
                        Transparente desde o primeiro acesso
                      </p>

                      <p className="mt-1 text-sm leading-6 text-orange-800/80">
                        Você testa primeiro, entende o sistema e só depois decide
                        se quer seguir com o Menuzi.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section
        id="faq"
        className="bg-neutral-50 px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
      >
        <div className="mx-auto w-full max-w-4xl">
          <Reveal>
            <SectionHeader
              eyebrow="FAQ"
              title="Dúvidas antes de começar?"
              description="Separei as perguntas que normalmente aparecem antes de testar o Menuzi."
              theme="light"
              center
            />
          </Reveal>

          <div className="mt-9 space-y-3 sm:mt-12 sm:space-y-4">
            {faqs.map((faq, index) => (
              <Reveal key={faq.question} delay={index * 100}>
                <details className="menuzi-glass-soft group rounded-3xl p-5 transition hover:-translate-y-0.5 sm:p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50">
                        <HelpCircle className="h-5 w-5 text-orange-500" />
                      </div>

                      <h3 className="text-sm font-semibold text-neutral-950 sm:text-base">
                        {faq.question}
                      </h3>
                    </div>

                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-orange-500 transition group-open:rotate-180">
                      <ChevronDown className="h-5 w-5" />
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

      <section className="relative overflow-hidden bg-white px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="menuzi-glass-dark menuzi-glass-highlight mx-auto max-w-7xl rounded-4xl p-6 text-white sm:p-8 lg:p-10">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-orange-400 sm:text-sm">
                Comece agora
              </p>

              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Vamos colocar sua operação em ordem?
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-neutral-400">
                Crie sua conta, configure sua loja e veja como o Menuzi pode
                ajudar na rotina do seu atendimento.
              </p>
            </div>

            <div className="grid gap-3 sm:flex sm:flex-row">
              <Link
                href="/cadastro"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-7 text-sm font-semibold text-white shadow-xl shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-orange-600"
              >
                Criar conta grátis
                <ArrowRight className="h-4 w-4" />
              </Link>

              <a
                href={supportWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-neutral-700 bg-neutral-900 px-7 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                <MessageCircle className="h-4 w-4" />
                Falar com suporte
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-200 bg-white px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-3">
          <div>
            <MenuziLogo size="md" />

            <p className="mt-4 max-w-md text-sm leading-7 text-neutral-600">
              {companyInfo.description}
            </p>

            <div className="mt-5 flex items-center gap-3">
              <a
                href={companyInfo.instagram}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition hover:bg-neutral-50 hover:text-orange-500"
                aria-label="Instagram"
              >
                <span className="text-xs font-bold">IG</span>
              </a>

              <a
                href={companyInfo.facebook}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition hover:bg-neutral-50 hover:text-orange-500"
                aria-label="Facebook"
              >
                <span className="text-xs font-bold">FB</span>
              </a>

              <a
                href={companyInfo.website}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition hover:bg-neutral-50 hover:text-orange-500"
                aria-label="Site"
              >
                <Globe2 className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-neutral-950">Dados da empresa</h3>

            <div className="mt-4 space-y-3 text-sm text-neutral-600">
              <p>{companyInfo.name}</p>
              <p>{companyInfo.email}</p>
              <p>{companyInfo.phone}</p>
              <p>{companyInfo.address}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-neutral-950">Links</h3>

            <div className="mt-4 grid gap-3 text-sm text-neutral-600">
              <a href="#servicos" className="transition hover:text-orange-500">
                Serviços
              </a>
              <a
                href="#como-funciona"
                className="transition hover:text-orange-500"
              >
                Como funciona
              </a>
              <a href="#precos" className="transition hover:text-orange-500">
                Preços
              </a>
              <a href="#faq" className="transition hover:text-orange-500">
                FAQ
              </a>
              <a
                href={supportWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="transition hover:text-orange-500"
              >
                Falar com suporte
              </a>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-3 border-t border-neutral-200 pt-6 text-sm text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Menuzi. Todos os direitos reservados.
          </p>

          <Link
            href="/login"
            className="font-semibold text-orange-500 transition hover:text-orange-600"
          >
            Acessar sistema
          </Link>
        </div>
      </footer>
    </main>
  );
}

function BrowserDashboardMockup() {
  return (
    <div className="menuzi-float flex items-center justify-center lg:justify-end">
      <div className="relative w-full max-w-xl">
        <div className="absolute -inset-4 rounded-4xl bg-orange-500/20 blur-3xl sm:-inset-6" />

        <SpotlightCard className="menuzi-glass menuzi-glass-highlight menuzi-glow-orange relative overflow-hidden rounded-4xl">
          <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-3 sm:gap-3 sm:px-4">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400 sm:h-3 sm:w-3" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 sm:h-3 sm:w-3" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-400 sm:h-3 sm:w-3" />
            </div>

            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-[10px] font-medium text-neutral-500 sm:px-4 sm:text-xs">
              <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-green-500" />
              <span className="truncate">menuzi.vercel.app/dashboard</span>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3 sm:mb-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400 sm:text-xs">
                  Dashboard
                </p>
                <h3 className="mt-1 text-xl font-semibold text-neutral-950 sm:text-2xl">
                  Seu Restaurante
                </h3>
              </div>

              <span className="rounded-full bg-green-50 px-3 py-1 text-[10px] font-semibold text-green-600 sm:text-xs">
                Caixa aberto
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <MockupStat label="Vendas hoje" value="R$ 1.248" />
              <MockupStat label="Pedidos" value="32" />
              <MockupStat label="Mesas" value="8/14" />
              <MockupStat label="Ticket" value="R$ 39" />
            </div>

            <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 sm:mt-5 sm:p-4">
              <div className="mb-3 flex items-center justify-between sm:mb-4">
                <p className="text-sm font-semibold text-neutral-950">
                  Rotina do dia
                </p>
                <p className="text-[10px] font-semibold text-orange-500 sm:text-xs">
                  Em tempo real
                </p>
              </div>

              <div className="grid gap-2 sm:gap-3">
                <MockupFlowItem
                  icon={Wallet}
                  title="Abrir caixa"
                  description="Valor inicial registrado"
                  done
                />
                <MockupFlowItem
                  icon={ClipboardList}
                  title="Registrar vendas"
                  description="PDV, mesas e delivery"
                  done
                />
                <MockupFlowItem
                  icon={ReceiptText}
                  title="Fechar caixa"
                  description="Conferência ao final do dia"
                  done={false}
                />
              </div>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}

function BrowserFeatureMockup() {
  return (
    <div className="menuzi-browser-shell-glass rounded-4xl p-3 sm:p-4">
      <div className="overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-950">
        <div className="flex items-center gap-2 border-b border-neutral-800 bg-neutral-900 px-3 py-3 sm:gap-3 sm:px-4">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400 sm:h-3 sm:w-3" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 sm:h-3 sm:w-3" />
            <span className="h-2.5 w-2.5 rounded-full bg-green-400 sm:h-3 sm:w-3" />
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-neutral-800 bg-neutral-950 px-3 py-2 text-[10px] font-medium text-neutral-500 sm:px-4 sm:text-xs">
            <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-green-400" />
            <span className="truncate">menuzi.vercel.app/dashboard</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5">
          <DarkModuleCard icon={LayoutDashboard} title="Dashboard" />
          <DarkModuleCard icon={Table2} title="Mesas" />
          <DarkModuleCard icon={QrCode} title="Cardápio QR" />
          <DarkModuleCard icon={Truck} title="Delivery" />
          <DarkModuleCard icon={Boxes} title="Estoque" />
          <DarkModuleCard icon={BarChart3} title="Relatórios" />
        </div>

        <div className="border-t border-neutral-800 p-4 sm:p-5">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">
                  Pedido #128
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Mesa 04 • Em preparo
                </p>
              </div>

              <span className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-400">
                R$ 86,50
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MockupStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="menuzi-smooth-card rounded-2xl border border-neutral-200 bg-neutral-50 p-3 sm:p-4">
      <p className="text-xs text-neutral-500 sm:text-sm">{label}</p>
      <p className="mt-2 text-xl font-semibold text-neutral-950 sm:text-2xl">
        {value}
      </p>
    </div>
  );
}

function MockupFlowItem({
  icon: Icon,
  title,
  description,
  done,
}: {
  icon: ElementType;
  title: string;
  description: string;
  done: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3 py-3 sm:px-4">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
          done ? "bg-green-50 text-green-600" : "bg-orange-50 text-orange-500"
        }`}
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-neutral-950">
          {title}
        </p>
        <p className="truncate text-xs text-neutral-500">{description}</p>
      </div>
    </div>
  );
}

function DarkModuleCard({
  icon: Icon,
  title,
}: {
  icon: ElementType;
  title: string;
}) {
  return (
    <SpotlightCard className="menuzi-smooth-card rounded-2xl border border-neutral-800 bg-neutral-900 p-3 sm:p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 sm:h-10 sm:w-10">
          <Icon className="h-4 w-4 text-orange-400 sm:h-5 sm:w-5" />
        </div>

        <p className="text-sm font-semibold text-white">{title}</p>
      </div>
    </SpotlightCard>
  );
}

function PricingMiniCard({
  icon: Icon,
  title,
  description,
}: {
  icon: ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <Icon className="h-5 w-5 text-orange-500" />
      <p className="mt-3 text-sm font-semibold text-neutral-950">{title}</p>
      <p className="mt-1 text-xs leading-5 text-neutral-500">{description}</p>
    </div>
  );
}

function PriceReason({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-lg hover:shadow-orange-500/5">
      <div className="absolute right-5 top-4 text-4xl font-bold text-orange-500/10">
        {number}
      </div>

      <div className="relative flex gap-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-50">
          <CheckCircle2 className="h-4 w-4 text-orange-500" />
        </div>

        <div>
          <h3 className="font-semibold text-neutral-950">{title}</h3>

          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {description}
          </p>
        </div>
      </div>
    </div>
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
        className={`text-xs font-bold uppercase tracking-widest sm:text-sm ${
          isDark ? "text-orange-400" : "text-orange-500"
        }`}
      >
        {eyebrow}
      </span>

      <h2
        className={`mt-4 text-3xl font-semibold tracking-tight sm:text-5xl ${
          isDark ? "text-white" : "text-neutral-950"
        }`}
      >
        {title}
      </h2>

      <p
        className={`mt-4 text-sm leading-7 sm:mt-5 ${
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
        className={`h-full rounded-3xl p-5 sm:p-6 ${
          isDark ? "bg-neutral-950" : "bg-white"
        }`}
      >
        {children}
      </div>
    </SpotlightCard>
  );
}