"use client";

import { useActionState } from "react";
import { updateBranding, type BrandingState } from "@/app/(site)/dashboard/actions";

export function BrandingForm({ name, color }: { name: string; color: string }) {
  const [state, action, pending] = useActionState<BrandingState, FormData>(updateBranding, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium">Agency name on client reports</span>
        <input name="reportBrandName" defaultValue={name} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Report colour</span>
        <input name="reportColor" type="color" defaultValue={color} className="mt-1 block h-10 w-20 rounded border border-slate-300" />
      </label>
      {state.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
      {state.saved && <p className="text-sm text-emerald-700">Saved.</p>}
      <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Saving…" : "Save branding"}
      </button>
    </form>
  );
}
