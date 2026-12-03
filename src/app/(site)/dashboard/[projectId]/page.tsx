import { Suspense } from "react";
import { StaffWorkspace } from "./workspace";

export default function ProjectPage(props: PageProps<"/dashboard/[projectId]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading overview…</p>}>
      <StaffWorkspace params={props.params} searchParams={props.searchParams} section="overview" />
    </Suspense>
  );
}
