import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Crown,
  Gift,
  Lock,
  Package,
  Rocket,
  ShieldCheck,
  Truck,
  Zap,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";

const basicFeatures = [
  "Mesas e comandas",
  "Clientes",
  "Cardápio",
  "Financeiro",
  "Relatórios",
  "Configurações da loja",
];

const proFeatures = [
  "Tudo do plano Básico",
  "Vendas / PDV",
  "Pedidos centralizados",
  "Cozinha / KDS",
  "Delivery automático",
  "Estoque",
  "Programa de fidelidade",
  "WhatsApp integrado futuramente",
];

export default function UpgradePage() {
  return (
    <div>
      <PageHeader
        title="Escolha seu plano"
        description="Seu período de teste pode ter terminado ou algum recurso solicitado exige um plano ativo. Escolha o melhor plano para continuar usando o Menuzi."
      />

      <div className="mb-6 rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-orange-600 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-semibold text-orange-800 dark:text-orange-300">
                Ativação necessária
              </h2>

              <p className="mt-1 max-w-3xl text-sm leading-6 text-orange-800/80 dark:text-orange-300">
                Para continuar usando o sistema após o período de teste, escolha
                um plano e solicite a ativação. Por enquanto, a ativação é feita
                manualmente pelo administrador do Menuzi.
              </p>
            </div>
          </div>

          <Link
            href="/configuracoes"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-orange-200 bg-white px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-neutral-950 dark:text-orange-400 dark:hover:bg-orange-500/10"
          >
            Ver dados da loja
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ContentCard
          title="Plano Básico"
          description="Ideal para restaurantes que precisam controlar a operação principal sem automações avançadas."
        >
          <div className="space-y-6">
            <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-950 dark:bg-neutral-800">
                  <ChefHat className="h-6 w-6 text-white" />
                </div>

                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Plano
                  </p>

                  <h2 className="text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                    Básico
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Recursos essenciais para organizar atendimento, clientes,
                cardápio, financeiro e relatórios.
              </p>
            </div>

            <div className="space-y-3">
              {basicFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />

                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    {feature}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-neutral-500 dark:text-neutral-400" />

                <div>
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Melhor para operação simples
                  </p>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Recomendado para quem quer controlar o restaurante sem usar
                    módulos como Delivery, KDS, Estoque e PDV avançado.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:bg-neutral-900"
            >
              <Lock className="h-4 w-4" />
              Solicitar ativação do Básico
            </button>

            <p className="text-center text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              Após solicitar, o administrador poderá ativar o plano Básico para
              sua empresa.
            </p>
          </div>
        </ContentCard>

        <ContentCard
          title="Plano Pro"
          description="Para operações que precisam de automação completa, cozinha, delivery, estoque e PDV."
          className="border-orange-200 dark:border-orange-500/20"
        >
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-orange-500/20 blur-3xl" />

              <div className="relative flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500">
                  <Crown className="h-6 w-6 text-white" />
                </div>

                <div>
                  <p className="text-sm text-orange-700 dark:text-orange-400">
                    Plano
                  </p>

                  <h2 className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                    Pro
                  </h2>
                </div>
              </div>

              <p className="relative mt-4 text-sm leading-6 text-orange-800/80 dark:text-orange-300">
                Libera todos os módulos do Menuzi e prepara o restaurante para
                uma operação mais automatizada.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <Zap className="h-5 w-5 text-orange-500" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  PDV completo
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <Rocket className="h-5 w-5 text-orange-500" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Pedidos automáticos
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <Truck className="h-5 w-5 text-orange-500" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Delivery
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <Gift className="h-5 w-5 text-orange-500" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Fidelidade
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950 sm:col-span-2">
                <Package className="h-5 w-5 text-orange-500" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Estoque, KDS, Delivery e WhatsApp futuramente
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {proFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />

                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    {feature}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              <Crown className="h-4 w-4" />
              Solicitar ativação do Pro
            </button>

            <p className="text-center text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              Após solicitar, o administrador poderá ativar o plano Pro para sua
              empresa.
            </p>
          </div>
        </ContentCard>
      </div>

      <div className="mt-6">
        <ContentCard
          title="Como a ativação funciona?"
          description="Nesta primeira versão, a contratação ainda não possui pagamento online automático."
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                1. Escolha o plano
              </p>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                O restaurante escolhe se quer seguir no Básico ou no Pro.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                2. Solicite ativação
              </p>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                A solicitação será usada como indicação para ativação manual.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                3. Admin libera acesso
              </p>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                O administrador altera o plano da empresa e libera os módulos
                correspondentes.
              </p>
            </div>
          </div>
        </ContentCard>
      </div>
    </div>
  );
}