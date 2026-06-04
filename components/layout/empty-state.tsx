import { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
        <Icon className="h-6 w-6 text-orange-500" />
      </div>

      <h3 className="mt-4 font-semibold text-neutral-950 dark:text-neutral-50">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}