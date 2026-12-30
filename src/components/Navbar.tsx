"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  GraduationCap,
  Home,
  ShieldCheck,
  Sigma,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const navItems = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/math-test", label: "สมการ KaTeX", icon: Sigma },
  { href: "/login", label: "นักเรียน", icon: GraduationCap },
  { href: "/admin/students", label: "คุณครู", icon: ShieldCheck },
];

function NavLinks({ activePath }: { activePath: string | null }) {
  return (
    <nav aria-label="เมนูหลัก" className="flex items-center gap-1">
      {navItems.map(({ href, label, icon: Icon }) => {
        const isActive =
          activePath !== null &&
          (href === "/"
            ? activePath === "/"
            : activePath.startsWith(href) ||
              (href === "/login" &&
                (activePath.startsWith("/student") ||
                  activePath.startsWith("/dashboard") ||
                  activePath.startsWith("/library") ||
                  activePath.startsWith("/lessons") ||
                  activePath.startsWith("/exams") ||
                  activePath.startsWith("/profile") ||
                  activePath.startsWith("/leaderboard") ||
                  activePath.startsWith("/rewards"))) ||
              (href === "/admin/students" && activePath.startsWith("/admin")));

        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors sm:px-3 ${
              isActive
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveNavLinks() {
  const pathname = usePathname();
  return <NavLinks activePath={pathname} />;
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 text-foreground transition-opacity hover:opacity-90 sm:gap-2.5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-heading text-sm font-semibold tracking-tight sm:text-lg">
              คณิตศาสตร์ Byครูลัยลา
            </span>
            <span className="hidden truncate text-xs text-muted md:block">
              ห้องเรียนออนไลน์ ม.1–ม.6 • นำร่อง ม.2 &amp; ม.6
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Suspense fallback={<NavLinks activePath={null} />}>
            <ActiveNavLinks />
          </Suspense>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
