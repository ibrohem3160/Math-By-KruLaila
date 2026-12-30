import type { Metadata } from "next";
import { Prompt, Sarabun } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";

const prompt = Prompt({
  variable: "--font-prompt",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "คณิตศาสตร์ Byครูลัยลา",
    template: "%s | คณิตศาสตร์ Byครูลัยลา",
  },
  description:
    "ระบบการเรียนการสอนคณิตศาสตร์ออนไลน์ ม.1–ม.6 พร้อมวิดีโอบทเรียน สมการ KaTeX ระบบสอบออนไลน์ และรายงานผลตามหลักสูตร สพฐ.",
};

const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem('math-krulaila-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = stored ? stored === 'dark' : prefersDark;
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${prompt.variable} ${sarabun.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-border bg-surface py-6 text-center text-sm text-muted">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <p className="font-heading font-medium text-foreground">
                คณิตศาสตร์ Byครูลัยลา
              </p>
              <p className="mt-1 text-xs text-muted">
                Sprint 0 Foundation • Next.js + Tailwind CSS + KaTeX + Supabase
                (Zero-Card Architecture)
              </p>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
