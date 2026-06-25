import Image from "next/image";
import Link from "next/link";

type MenuziLogoProps = {
  href?: string;
  size?: "sm" | "md" | "lg";
  variant?: "auto" | "black" | "white";
  showDot?: boolean;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

const MENUZI_LOGO_BLACK_SRC = "/brand/menuzi-logo-black.svg";
const MENUZI_LOGO_WHITE_SRC = "/brand/menuzi-logo-white.svg";

export function MenuziLogo({
  href = "/",
  size = "md",
  variant = "auto",
  showDot = false,
  className = "",
  imageClassName = "",
  priority = false,
}: MenuziLogoProps) {
  const sizeClass = {
    sm: "h-6",
    md: "h-8",
    lg: "h-10",
  }[size];

  const logoClassName = `w-auto ${sizeClass} ${imageClassName}`;

  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 ${className}`}
      aria-label="Menuzi"
    >
      {variant === "black" && (
        <Image
          src={MENUZI_LOGO_BLACK_SRC}
          alt="Menuzi"
          width={180}
          height={54}
          priority={priority}
          unoptimized
          className={logoClassName}
        />
      )}

      {variant === "white" && (
        <Image
          src={MENUZI_LOGO_WHITE_SRC}
          alt="Menuzi"
          width={180}
          height={54}
          priority={priority}
          unoptimized
          className={logoClassName}
        />
      )}

      {variant === "auto" && (
        <>
          <Image
            src={MENUZI_LOGO_BLACK_SRC}
            alt="Menuzi"
            width={180}
            height={54}
            priority={priority}
            unoptimized
            className={`${logoClassName} dark:hidden`}
          />

          <Image
            src={MENUZI_LOGO_WHITE_SRC}
            alt="Menuzi"
            width={180}
            height={54}
            priority={priority}
            unoptimized
            className={`hidden ${logoClassName} dark:block`}
          />
        </>
      )}

      {showDot && (
        <span className="mb-1 h-2 w-2 rounded-full bg-orange-500 shadow-sm shadow-orange-500/40" />
      )}
    </Link>
  );
}