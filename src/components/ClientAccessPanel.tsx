"use client";

import { useActionState } from "react";
import type { User } from "@/lib/domain/types";
import { inviteClient, revokeClient, setShareLink, type ClientAccessState } from "@/app/(site)/dashboard/actions";

export function ClientAccessPanel({
  projectId, clients, shareLinkEnabled, reportPath,
}: { projectId: string; clients: User[]; shareLinkEnabled: boolean; reportPath: string }) {
  const [state, action, pending] = useActionState<ClientAccessState, FormData>(inviteClient.bind(null, projectId), {});

  return (
    <section className="mt-12 rounded-xl border border-slate-200 bg-white p-5 space-y-6">
      <div>
        <h2 className="font-semibold">Client access</h2>
        <p className="text-sm text-slate-600 mt-1">
          People you add here sign in to their own dashboard and see this site only, read-only. They never see your other clients.
        </p>
      </div>

      {clients.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {clients.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span><span className="font-medium">{c.name}</span> <span className="text-slate-500">{c.email}</span></span>
              <form action={revokeClient.bind(null, projectId, c.id)}>
                <button type="submit" className="text-rose-600 hover:underline">Remove access</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={action} className="flex flex-col sm:flex-row gap-2">
        <input name="clientName" placeholder="Name (optional)" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input name="email" type="email" required placeholder="client@company.com" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending ? "Adding…" : "Give access"}
        </button>
      </form>
      {state.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
      {state.message && <p className="text-sm text-emerald-700">{state.message}</p>}

      <div className="border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold">Public report link</h3>
        <p className="text-sm text-slate-600 mt-1">
          {shareLinkEnabled
            ? "On: anyone with the link can view the report without signing in."
            : "Off: only signed-in people with access can view the report."}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <form action={setShareLink.bind(null, projectId, !shareLinkEnabled)}>
            <button type="submit" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100">
              {shareLinkEnabled ? "Turn off public link" : "Turn on public link"}
            </button>
          </form>
          {shareLinkEnabled && <a href={reportPath} className="text-sm text-indigo-600 hover:underline">Open link</a>}
        </div>
      </div>
    </section>
  );
}
