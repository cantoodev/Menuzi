type PageHeaderProps = {
  title: string;
  description: string;
};

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <div className="menuzi-soft-enter relative mb-6 overflow-hidden rounded-3xl border border-neutral-200 bg-white/75 p-5 shadow-sm backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-900/55 sm:mb-8 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-orange-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-10 h-36 w-36 rounded-full bg-orange-400/10 blur-3xl" />

      <div className="relative">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500 menuzi-badge-pulse" />
          Menuzi
        </div>

        <h1 className="menuzi-page-title text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      </div>
    </div>
  );
}