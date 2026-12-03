import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProjectForm } from "@/components/ProjectForm";
import { currentWorkspaceId, repo } from "@/lib/data";
import { projectToFormValues } from "@/lib/data/validation";
import { deleteProject, updateProject } from "../../actions";

export default function SettingsPage(props: PageProps<"/dashboard/[projectId]/settings">) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <Settings params={props.params} />
      </Suspense>
    </div>
  );
}

async function Settings({ params }: { params: Promise<{ projectId: string }> }) {
  await connection();
  const { projectId } = await params;
  const project = await repo().getProject(projectId);
  if (!project || project.workspaceId !== (await currentWorkspaceId())) notFound();

  return (
    <>
      <Link href={`/dashboard/${project.id}`} className="text-sm text-slate-500 hover:text-slate-800">← {project.name}</Link>
      <h1 className="text-2xl font-semibold mt-1 mb-6">Edit client</h1>
      <ProjectForm action={updateProject.bind(null, project.id)} initial={projectToFormValues(project)} submitLabel="Save changes" />

      <details className="mt-12 rounded-xl border border-rose-200 bg-white p-5">
        <summary className="cursor-pointer font-medium text-rose-700">Delete this client</summary>
        <p className="text-sm text-slate-600 mt-2">This removes the client, its tracking history and its report link. It cannot be undone.</p>
        <form action={deleteProject.bind(null, project.id)} className="mt-3">
          <button type="submit" className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700">
            Delete {project.name}
          </button>
        </form>
      </details>
    </>
  );
}
