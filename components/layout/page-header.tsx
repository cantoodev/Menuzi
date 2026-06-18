type PageHeaderProps = {
  title: string;
  description: string;
};

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="menuzi-soft-enter mb-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500 menuzi-badge-pulse" />

            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400 dark:text-neutral-600">
              Menuzi
            </span>
          </div>

          <h1 className="font-space-grotesk text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-[1.7rem]">
            {title}
          </h1>

          <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            {description}
          </p>
        </div>
      </div>
    </header>
  );
}