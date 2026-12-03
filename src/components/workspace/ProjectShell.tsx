import Link from "next/link";
import type { ReactNode } from "react";
import type { Project } from "@/lib/domain/types";
import { NAV_GROUPS, sectionHref, type SectionId } from "./nav";

/**
 * Two-column workspace for one site: grouped section navigation on the left,
 * the section's content on the right. Used by agency staff and by the client portal.
 */
export function ProjectShell({
  project, active, basePath, top, footerLinks, accent = "#4f46e5", children,
}: {
  project: Project;
  active: SectionId | "settings";
  basePath: string;
  /** Shown above the nav: a back link for staff, the agency brand for clients. */
  top?: ReactNode;
  footerLinks?: { href: string; label: string; id?: string }[];
  accent?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] bg-slate-50">
      <aside className="hidden md:flex print:hidden w-60 flex-none flex-col border-r border-slate-200 bg-white">
        <div className="sticky top-0 flex max-h-screen flex-col overflow-y-auto px-3 py-5">
          {top}
          <div className="px-2 mb-5">
            <div className="text-sm font-semibold truncate">{project.brand.name}</div>
            <div className="text-xs text-slate-500 truncate">{project.brand.domain}</div>
          </div>
          <nav aria-label="Sections" className="space-y-5">
            {NAV_GROUPS.map((g) => (
              <div key={g.label}>
                <div className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g.label}</div>
                <ul>
                  {g.items.map((it) => {
                    const on = it.id === active;
                    return (
                      <li key={it.id}>
                        <Link
                          href={sectionHref(basePath, it.id)}
                          aria-current={on ? "page" : undefined}
                          className={`flex items-center justify-between rounded-md px-2 py-1.5 text-sm ${on ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
                          style={on ? { boxShadow: `inset 3px 0 0 ${accent}` } : undefined}
                        >
                          {it.label}
                          {it.soon && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium text-slate-500">Soon</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          {footerLinks && footerLinks.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4 space-y-0.5">
              {footerLinks.map((l) => (
                <Link
                  key={l.href} href={l.href}
                  className={`block rounded-md px-2 py-1.5 text-sm ${l.id === active ? "bg-slate-100 font-medium" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Section picker for small screens */}
        <nav aria-label="Sections" className="md:hidden flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 text-sm">
          {NAV_GROUPS.flatMap((g) => g.items).map((it) => (
            <Link key={it.id} href={sectionHref(basePath, it.id)} className={`whitespace-nowrap rounded-md px-2 py-1 ${it.id === active ? "bg-slate-900 text-white" : "text-slate-600"}`}>
              {it.label}
            </Link>
          ))}
        </nav>
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">{children}</div>
      </div>
    </div>
  );
}
