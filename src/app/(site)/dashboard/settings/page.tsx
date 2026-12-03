import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandingForm } from "@/components/BrandingForm";
import { repo } from "@/lib/data";
import { requireStaff } from "@/lib/auth/session";
import { getPlan } from "@/lib/plans";

export const metadata = { title: "Agency settings · Searchlight" };

export default function AgencySettingsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← All clients</Link>
      <h1 className="text-2xl font-semibold mt-1 mb-6">Agency settings</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  await connection();
  const viewer = await requireStaff();
  const workspace = await repo().getWorkspace(viewer.workspaceId);
  if (!workspace) return <p>Workspace not found.</p>;
  const plan = getPlan(workspace.plan);
  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold mb-1">White-label reports</h2>
        <p className="text-sm text-slate-600 mb-4">Client reports show your agency name and colour, not Searchlight.</p>
        <BrandingForm name={workspace.reportBrandName} color={workspace.reportColor} />
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold mb-1">Plan</h2>
        <p className="text-sm text-slate-600">
          {plan.name}, ${plan.priceUsd}/month: {plan.clientSites} client sites, {plan.trackedKeywords.toLocaleString("en-US")} keywords, {plan.aiPrompts} AI prompts.{" "}
          <Link href="/pricing" className="text-indigo-600 hover:underline">Compare plans</Link>
        </p>
      </section>
    </div>
  );
}
