import type { ReactNode } from "react";

type ContentCardProps = {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
};

export function ContentCard({
  title,
  description,
  children,
  className = "",
}: ContentCardProps) {
  const hasHeader = Boolean(title || description);

  return (
    <section
      className={`menuzi-soft-enter overflow-hidden rounded-3xl border border-neutral-200/80 bg-white/80 shadow-sm shadow-neutral-950/[0.03] backdrop-blur-sm transition dark:border-neutral-800/80 dark:bg-neutral-950/60 dark:shadow-black/20 ${className}`}
    >
      {hasHeader && (
        <div className="border-b border-neutral-200/70 px-5 py-4 dark:border-neutral-800/80">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {title && (
                <h2 className="font-space-grotesk text-base font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                  {title}
                </h2>
              )}

              {description && (
                <p className="mt-1 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  {description}
                </p>
              )}
            </div>

            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-orange-500 dark:bg-neutral-900 sm:flex">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
            </div>
          </div>
        </div>
      )}

      <div className="p-5">{children}</div>
    </section>
  );
}