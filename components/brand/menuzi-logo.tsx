import Link from "next/link";

type MenuziLogoProps = {
  href?: string;
  size?: "sm" | "md" | "lg";
  showDot?: boolean;
  className?: string;
};

export function MenuziLogo({
  href = "/",
  size = "md",
  showDot = true,
  className = "",
}: MenuziLogoProps) {
  const sizeClass = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl",
  }[size];

  return (
    <Link href={href} className={`inline-flex items-center gap-1 ${className}`}>
      <span
        className={`bg-gradient-to-r from-neutral-950 via-orange-500 to-neutral-950 bg-[length:220%_100%] bg-clip-text font-semibold tracking-tight text-transparent dark:from-white dark:via-orange-400 dark:to-white ${sizeClass}`}
      >
        Menuzi
      </span>

      {showDot && (
        <span className="mb-1 h-2 w-2 rounded-full bg-orange-500 shadow-sm shadow-orange-500/40" />
      )}
    </Link>
  );
}