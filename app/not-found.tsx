import Link from "next/link";
import {
  ArrowLeft,
  ChefHat,
  Home,
  SearchX,
  UtensilsCrossed,
} from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-100 px-4 py-10 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-4xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900 lg:grid-cols-[1fr_0.9fr]">
        <section className="flex min-h-155 flex-col justify-center px-6 py-10 sm:px-10 lg:px-16">
          <div className="mx-auto w-full max-w-md">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500">
                <ChefHat className="h-6 w-6 text-white" />
              </div>

              <div>
                <p className="text-xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                  Menuzi
                </p>

                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Gestão para restaurantes
                </p>
              </div>
            </div>

            <div className="mt-14">
              <span className="inline-flex rounded-full bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-600 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                Erro 404
              </span>

              <h1 className="mt-6 text-4xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-5xl">
                Ops! Essa página não foi encontrada.
              </h1>

              <p className="mt-5 text-base leading-7 text-neutral-500 dark:text-neutral-400">
                O endereço acessado pode estar incorreto, a página pode ter sido
                movida ou talvez você não tenha permissão para visualizar este
                conteúdo.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <Home className="h-4 w-4" />
                Ir para o dashboard
              </Link>

              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar ao início
              </Link>
            </div>

            <div className="mt-10 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                Precisa de ajuda?
              </p>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Confira se o link está correto ou retorne ao painel para acessar
                as áreas principais do sistema.
              </p>
            </div>
          </div>
        </section>

        <section className="hidden p-5 lg:block">
          <div className="relative flex h-full min-h-145 overflow-hidden rounded-3xl bg-orange-100 dark:bg-orange-500/10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.9)_0_2px,transparent_3px),radial-gradient(circle_at_80%_30%,rgba(255,255,255,0.7)_0_2px,transparent_3px),radial-gradient(circle_at_45%_55%,rgba(255,255,255,0.75)_0_3px,transparent_4px)]" />

            <div className="relative z-10 flex w-full flex-col justify-between p-10">
              <div>
                <span className="inline-flex rounded-full bg-white/70 px-4 py-2 text-xs font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-neutral-950/50 dark:text-orange-400 dark:ring-orange-500/20">
                  Página indisponível
                </span>

                <h2 className="mt-5 max-w-sm text-4xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                  Até os melhores cardápios podem perder uma página.
                </h2>

                <p className="mt-4 max-w-sm text-sm leading-6 text-neutral-700 dark:text-neutral-300">
                  Volte para o painel e continue gerenciando mesas, pedidos,
                  caixa, estoque e relatórios.
                </p>
              </div>

              <div className="grid gap-4">
                <div className="ml-auto w-72 rounded-3xl border border-white/60 bg-white/80 p-5 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/70">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500">
                      <SearchX className="h-5 w-5 text-white" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Página não encontrada
                      </p>

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Código 404
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl bg-neutral-50 p-4 dark:bg-neutral-900">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Rota acessada
                    </p>

                    <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      Indisponível
                    </p>
                  </div>
                </div>

                <div className="w-80 rounded-3xl border border-white/60 bg-white/80 p-5 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/70">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-950 dark:bg-orange-500">
                      <UtensilsCrossed className="h-5 w-5 text-white" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Continue no Menuzi
                      </p>

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Acesse o painel principal
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute bottom-10 right-10 h-36 w-36 rounded-full bg-orange-500/20 blur-3xl" />
              <div className="absolute right-12 top-12 h-28 w-28 rounded-full bg-white/40 blur-2xl dark:bg-orange-400/10" />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}