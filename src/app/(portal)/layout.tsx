import { Suspense } from "react";
import { UserMenu } from "@/components/UserMenu";

/** Client portal: no Searchlight marketing navigation, the agency's branding is shown per page. */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl flex items-center justify-end px-6 h-12">
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </>
  );
}
