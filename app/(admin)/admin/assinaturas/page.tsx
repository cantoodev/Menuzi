import { redirect } from "next/navigation";
import { CreditCard } from "lucide-react";

import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin/assinaturas");
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    redirect("/dashboard");
  }

  const role = profileData?.[0]?.role;

  if (role !== "admin") {
    redirect("/dashboard");
  }
}

export default async function AdminBasePage() {
  await requireAdmin();

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
            <CreditCard className="h-3.5 w-3.5" />
            Admin
          </span>

          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
            Assinaturas
          </h1>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            Controle administrativo de planos, trials, renovações e empresas próximas do vencimento.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <CreditCard className="mx-auto h-10 w-10 text-neutral-400" />

          <h2 className="mt-4 text-lg font-black">Página base criada</h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            Esta página já está conectada à sidebar do Admin. As funções específicas podem ser evoluídas sem mudar a estrutura de rotas.
          </p>
        </div>
      </section>
    </main>
  );
}
