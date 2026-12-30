"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenCheck,
  ClipboardList,
  FileSpreadsheet,
  Gift,
  HardDrive,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";

const ADMIN_TABS = [
  {
    href: "/admin/students",
    label: "นักเรียน",
    icon: Users,
  },
  {
    href: "/admin/curriculum",
    label: "หลักสูตร",
    icon: BookOpenCheck,
  },
  {
    href: "/admin/exams",
    label: "ข้อสอบ",
    icon: ClipboardList,
  },
  {
    href: "/admin/exam-control",
    label: "คุมสอบ",
    icon: Radio,
  },
  {
    href: "/admin/grading",
    label: "ตรวจ AI",
    icon: Sparkles,
  },
  {
    href: "/admin/reports",
    label: "ปพ.5 / วPA",
    icon: FileSpreadsheet,
  },
  {
    href: "/admin/rewards",
    label: "ร้านค้า",
    icon: Gift,
  },
  {
    href: "/admin/storage-cleanup",
    label: "Storage",
    icon: HardDrive,
  },
];

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="เมนูผู้ดูแลระบบ"
      className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-2 shadow-xs"
    >
      {ADMIN_TABS.map(({ href, label, icon: Icon }) => {
        const isActive = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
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
