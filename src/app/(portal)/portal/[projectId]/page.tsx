import { Suspense } from "react";
import { ClientWorkspace } from "./workspace";

export const metadata = { title: "Your dashboard", robots: { index: false, follow: false } };

export default function ClientDashboardPage(props: PageProps<"/portal/[projectId]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading your dashboard…</p>}>
      <ClientWorkspace params={props.params} searchParams={props.searchParams} section="overview" />
    </Suspense>
  );
}
