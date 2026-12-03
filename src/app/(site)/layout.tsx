import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/UserMenu";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto max-w-6xl flex items-center gap-6 px-6 h-14">
          <Link href="/" className="font-semibold text-lg tracking-tight">
            <span className="text-indigo-600">●</span> Searchlight
          </Link>
          <Link href="/" className="text-sm text-slate-600 hover:text-slate-900">Free AI audit</Link>
          <Link href="/pricing" className="text-sm text-slate-600 hover:text-slate-900">Pricing</Link>
          <div className="ml-auto">
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          </div>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">Searchlight (working name)</footer>
    </>
  );
}
