type ContentCardProps = {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
};

export function ContentCard({
  title,
  description,
  children,
  className = "",
}: ContentCardProps) {
  return (
    <div className={`menuzi-card menuzi-soft-enter ${className}`}>
      {(title || description) && (
        <div className="menuzi-card-header px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              {title && (
                <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                  {title}
                </h2>
              )}

              {description && (
                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  {description}
                </p>
              )}
            </div>

            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20 sm:flex">
              <span className="h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_18px_rgba(249,115,22,0.65)]" />
            </div>
          </div>
        </div>
      )}

      <div className="p-5">{children}</div>
    </div>
  );
}