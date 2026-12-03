import { Suspense } from "react";
import { StaffWorkspace } from "../workspace";

export default function ProjectSectionPage(props: PageProps<"/dashboard/[projectId]/[section]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <StaffWorkspace params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
