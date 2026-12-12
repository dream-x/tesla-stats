import Link from "next/link";
import { t } from "@/lib/i18n";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-white/10">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm sm:gap-x-5">
          <Link href="/" className="font-semibold tracking-wide text-white">
            ⚡ Tesla Stats
          </Link>
          <Link href="/" className="text-neutral-400 hover:text-white">
            {t.nav.stats}
          </Link>
          <Link href="/data" className="text-neutral-400 hover:text-white">
            {t.nav.data}
          </Link>
          <Link href="/health" className="text-neutral-400 hover:text-white">
            {t.nav.health}
          </Link>
          <Link href="/widget" className="text-neutral-400 hover:text-white">
            {t.nav.widget}
          </Link>
          <Link href="/settings" className="ml-auto text-neutral-400 hover:text-white">
            {t.nav.settings}
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
