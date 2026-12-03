import { Suspense } from "react";
import { ClientWorkspace } from "../workspace";

export const metadata = { title: "Your dashboard", robots: { index: false, follow: false } };

export default function ClientSectionPage(props: PageProps<"/portal/[projectId]/[section]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <ClientWorkspace params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
