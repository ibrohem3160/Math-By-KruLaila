"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, Sigma, Home } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const navItems = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/math-test", label: "ทดสอบสมการ KaTeX", icon: Sigma },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="font-heading text-base font-semibold tracking-tight sm:text-lg">
              คณิตศาสตร์ Byครูลัยลา
            </span>
            <span className="hidden text-xs text-muted sm:block">
              ห้องเรียนออนไลน์ ม.1–ม.6 • นำร่อง ม.2 &amp; ม.6
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav aria-label="เมนูหลัก" className="flex items-center gap-1">
            {navItems.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
