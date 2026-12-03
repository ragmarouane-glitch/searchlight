import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { canViewProject, isAgencyStaff } from "@/lib/auth/access";
import { requireViewer } from "@/lib/auth/session";
import type { Project } from "@/lib/domain/types";

export const metadata = { title: "Your dashboard" };

export default function PortalHome() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <SiteList />
      </Suspense>
    </div>
  );
}

async function SiteList() {
  await connection();
  const viewer = await requireViewer();
  if (isAgencyStaff(viewer)) redirect("/dashboard");

  const projects = (await Promise.all(viewer.clientAccess.map((a) => repo().getProject(a.projectId))))
    .filter((p): p is Project => Boolean(p) && canViewProject(viewer, p!));
  if (projects.length === 1) redirect(`/portal/${projects[0].id}`);

  return (
    <>
      <h1 className="text-2xl font-semibold">Your sites</h1>
      {projects.length === 0 ? (
        <p className="mt-4 text-slate-600">You don&apos;t have access to any site yet. Ask your agency to add you.</p>
      ) : (
        <ul className="mt-6 space-y-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/portal/${p.id}`} className="block rounded-lg border border-slate-200 bg-white px-4 py-3 hover:border-indigo-500">
                <div className="font-medium">{p.brand.name}</div>
                <div className="text-sm text-slate-500">{p.brand.domain}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
