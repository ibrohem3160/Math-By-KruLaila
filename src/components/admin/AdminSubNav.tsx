"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, Users } from "lucide-react";

const ADMIN_TABS = [
  {
    href: "/admin/students",
    label: "จัดการนักเรียน & ปีการศึกษา",
    icon: Users,
  },
  {
    href: "/admin/curriculum",
    label: "หลักสูตร ตัวชี้วัด & บทเรียน",
    icon: BookOpenCheck,
  },
];

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="เมนูผู้ดูแลระบบ"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-xs"
    >
      {ADMIN_TABS.map(({ href, label, icon: Icon }) => {
        const isActive = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              isActive
                ? "bg-accent text-white shadow-xs"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
